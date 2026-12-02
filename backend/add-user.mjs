import 'dotenv/config'
import mongoose from 'mongoose'
const realUri = process.env.MONGODB_URI
const scratchUri = realUri.replace(/\/shopgenius(\?|$)/, '/shopgenius_e2e_tmp$1')
const conn = await mongoose.createConnection(scratchUri, { serverSelectionTimeoutMS: 15000, family: 4 }).asPromise()
const bcrypt = (await import('bcryptjs')).default
const passwordHash = await bcrypt.hash('test-password-123', 4)
await conn.db.collection('users').updateOne({ email: 'shopper@example.com' }, { $set: { name: 'Test Shopper', email: 'shopper@example.com', role: 'customer', passwordHash, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } }, { upsert: true })
console.log('user ready')
await conn.close()
