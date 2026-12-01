import mongoose from 'mongoose'

let cachedConnection = null
let cachedPromise = null

export async function connectDatabase() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required')

  // Reuse an already-open connection instead of creating another one.
  if (mongoose.connection.readyState === 1) {
    return cachedConnection || mongoose.connection
  }

  // Reuse an in-flight connection attempt.
  if (mongoose.connection.readyState === 2 && cachedPromise) {
    return cachedPromise
  }

  // Reset stale state after a disconnect or failed attempt before reconnecting.
  cachedPromise = null
  cachedConnection = null

  cachedPromise = mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    maxPoolSize: 10,
    family: 4
  }).then((conn) => {
    cachedConnection = conn
    console.log(`MongoDB connected: ${mongoose.connection.name}`)
    return conn
  }).catch((error) => {
    cachedPromise = null
    cachedConnection = null
    throw error
  })

  return cachedPromise
}
