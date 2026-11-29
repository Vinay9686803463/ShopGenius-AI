import mongoose from 'mongoose'

let cachedConnection = null
let cachedPromise = null

export async function connectDatabase() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required')
  if (mongoose.connection.readyState === 1) return mongoose.connection
  if (cachedPromise) return cachedPromise
  cachedPromise = mongoose.connect(process.env.MONGODB_URI).then((conn) => {
    cachedConnection = conn
    console.log(`MongoDB connected: ${mongoose.connection.name}`)
    return conn
  }).catch((error) => {
    cachedPromise = null
    throw error
  })
  return cachedPromise
}
