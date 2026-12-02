import 'dotenv/config'
import mongoose from 'mongoose'

const realUri = process.env.MONGODB_URI
const scratchUri = realUri.replace(/\/shopgenius(\?|$)/, '/shopgenius_e2e_tmp$1')

const realConn = await mongoose.createConnection(realUri, { serverSelectionTimeoutMS: 15000, family: 4 }).asPromise()
const realDb = realConn.db
const realProduct = await realDb.collection('products').findOne({ name: /minimalist smart watch/i })
const realInventory = await realDb.collection('inventories').findOne({ product: realProduct._id })
const realCategory = await realDb.collection('categories').findOne({ _id: realProduct.category })
await realConn.close()

const conn = await mongoose.createConnection(scratchUri, { serverSelectionTimeoutMS: 15000, family: 4 }).asPromise()
const db = conn.db
await db.dropDatabase()
await db.collection('categories').insertOne({ ...realCategory })
const product = { ...realProduct }
product.images = ['https://example.test/PRODUCT-DEFAULT']
product.colorImages = { Black: 'https://example.test/C-BLACK', Silver: 'https://example.test/C-SILVER', 'Rose Gold': 'https://example.test/C-ROSEGOLD', White: 'https://example.test/C-WHITE' }
product.strapTypeImages = { Silicone: 'https://example.test/S-SILICONE', Metal: 'https://example.test/S-METAL' }
product.variants = realProduct.variants.map((v) => ({ ...v }))
// give exactly one combination its own variant image
const blackMetal = product.variants.find((v) => v.attributes?.Color === 'Black' && v.attributes?.['Strap Type'] === 'Metal')
blackMetal.images = ['https://example.test/V-BLACK-METAL']
await db.collection('products').insertOne(product)
await db.collection('inventories').insertOne({ ...realInventory })
await conn.close()

process.env.MONGODB_URI = scratchUri
process.env.PORT = '5601'
process.env.CLIENT_URL = 'http://localhost:5174'
process.env.JWT_SECRET = process.env.JWT_SECRET || 'e2e-secret-e2e-secret-e2e-secret'
process.env.EMAIL_NOTIFICATIONS_ENABLED = 'false'

const { app } = await import('./src/app.js')
app.listen(5601, () => console.log('E2E backend on 5601; scratch db ready'))
// keep process alive
setInterval(() => {}, 1 << 30)
