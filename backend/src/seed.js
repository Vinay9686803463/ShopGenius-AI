import 'dotenv/config'
import { connectDatabase } from './config/db.js'
import { Category, Inventory, Product, User } from './models/index.js'

const products=[
  ['Premium Wireless Headphones','Electronics',249900,399900,4.8,124,'Best Seller','walnut and black',['Black','Brown']],
  ['Classic Everyday Sneakers','Fashion',189900,299900,4.6,98,'Trending','white and sage',['White','Green']],
  ['Minimalist Smart Watch','Electronics',329900,499900,4.7,86,'Popular','sage and silver',['Green','Silver']],
  ['Premium Leather Backpack','Accessories',159900,249900,4.5,73,'New','brown',['Brown']],
  ['Modern Running Shoes','Fashion',219900,349900,4.8,112,'Top Rated','stone and charcoal',['Black','White']],
  ['Elegant Sunglasses','Accessories',99900,159900,4.4,64,'Sale','amber',['Brown','Black']],
]
await connectDatabase()
const categories={}
for(const name of ['Electronics','Fashion','Accessories']) categories[name]=await Category.findOneAndUpdate({name},{name,slug:name.toLowerCase()},{upsert:true,new:true})
for(const [name,categoryName,price,compareAt,rating,reviewCount,badge,description,colors] of products){const product=await Product.findOneAndUpdate({name},{name,categoryName,category:categories[categoryName]._id,brand:'ShopGenius Edit',pricePaise:price,compareAtPaise:compareAt,rating,reviewCount,description:`A ${description} everyday essential from our demo collection. Product photography for this sample item was not included in the project files.`,colors,features:['Thoughtfully selected','Everyday essential'],active:true,popularity:100-reviewCount,badge},{upsert:true,new:true});await Inventory.findOneAndUpdate({product:product._id},{quantity:24,lowStockAt:5},{upsert:true})}
if(process.env.ADMIN_EMAIL&&process.env.ADMIN_PASSWORD){const existing=await User.findOne({email:process.env.ADMIN_EMAIL.toLowerCase()});if(!existing){const user=new User({name:'Store Admin',email:process.env.ADMIN_EMAIL,role:'admin'});await user.setPassword(process.env.ADMIN_PASSWORD);await user.save()}}
console.log('Demo catalogue seeded. This data is illustrative, not live store inventory.')
process.exit(0)
