import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { rateLimit } from 'express-rate-limit'
import { connectDatabase } from './config/db.js'
import api from './routes/api.js'

const app = express()
// Vercel runs behind a single reverse proxy hop; trust it so req.ip and rate limiting use X-Forwarded-For safely.
app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use(helmet())
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }))
app.use('/api/payments/webhook', express.raw({ type: 'application/json', limit: '256kb' }))
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())
app.use((req, res, next) => { if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) req.body = {}; next() })
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }))

app.use(async (req, res, next) => {
  try {
    await connectDatabase()
    next()
  } catch (error) {
    console.error('MongoDB connection diagnostic:', {
      name: error.name,
      code: error.code,
      codeName: error.codeName,
      message: String(error.message || 'Unknown error').replace(
        /mongodb(\+srv)?:\/\/[^@\s]+@/gi,
        'mongodb$1://[REDACTED]@'
      )
    })

    res.status(503).json({
      message: 'Database connection is unavailable.'
    })
  }
})
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'shopgenius-api' }))
app.use('/api', api)
app.get('/', (req, res) => res.json({ status: 'ok', message: 'ShopGenius AI API is running', service: 'shopgenius-api' }))
app.use((req, res) => res.status(404).json({ message: 'Route not found' }))
app.use((err, req, res, next) => {
  console.error(err.message)
  if (err.name === 'ValidationError') return res.status(400).json({ message: 'Please check the submitted details.' })
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid record id.' })
  if (err.code === 11000) return res.status(409).json({ message: 'This record already exists.' })
  res.status(err.status || 500).json({ message: err.status ? err.message : 'Something went wrong. Please try again.' })
})

export default app
export { app }
