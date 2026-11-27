import { Product } from '../models/index.js'

function extractFilters(message) {
  const lower=message.toLowerCase()
  const match=message.match(/(?:under|below|less than|max(?:imum)?(?: of)?)\s*₹?\s*([\d,]+)/i)
  const categoryMap={sneakers:'Fashion',shoes:'Fashion',fashion:'Fashion',watch:'Electronics',headphones:'Electronics',electronics:'Electronics',backpack:'Accessories',bag:'Accessories',sunglasses:'Accessories',accessories:'Accessories'}
  const category=Object.entries(categoryMap).find(([key])=>lower.includes(key))?.[1]
  const color=['black','white','brown','blue','red','green'].find((c)=>lower.includes(c))
  return {category,color,maxPrice:match?Number(match[1].replaceAll(',',''))*100:undefined}
}

export async function answerShoppingQuery(message) {
  const filters=extractFilters(message)
  const query={active:true}
  if(filters.category) query.categoryName=filters.category
  if(filters.maxPrice) query.pricePaise={$lte:filters.maxPrice}
  if(filters.color) query.colors={$regex:filters.color,$options:'i'}
  const products=await Product.find(query).sort({popularity:-1,rating:-1}).limit(8).lean()
  if(!process.env.GEMINI_API_KEY) return {reply:'The product catalogue is ready, but the AI concierge needs a Gemini API key before it can answer. Here are catalogue matches based on your request.',products:products.map(publicProduct)}
  const model=process.env.GEMINI_MODEL || 'gemini-2.0-flash'
  const catalog=products.map(p=>({id:String(p._id),name:p.name,brand:p.brand,priceINR:p.pricePaise/100,category:p.categoryName,colors:p.colors,features:p.features,rating:p.rating}))
  const prompt=`You are ShopGenius AI, a concise shopping assistant. Use only the supplied catalogue. Never invent price, availability, specifications, or product ids. If no product matches, say so. The listed prices are authoritative. Respond naturally and recommend relevant items from the catalogue.\nCustomer: ${message}\nCatalogue JSON: ${JSON.stringify(catalog)}`
  const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:0.35,maxOutputTokens:350}})})
  if(!response.ok) throw new Error('AI service is temporarily unavailable')
  const data=await response.json(); const reply=data.candidates?.[0]?.content?.parts?.map(x=>x.text||'').join('').trim()
  if(!reply) throw new Error('AI service returned an empty response')
  // Only these validated MongoDB records are returned as actionable recommendations.
  return {reply,products:products.map(publicProduct)}
}
function publicProduct(p) { return {id:String(p._id),name:p.name,price:p.pricePaise/100,category:p.categoryName,rating:p.rating,images:p.images} }
