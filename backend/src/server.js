import 'dotenv/config'
import { connectDatabase } from './config/db.js'
import mongoose from 'mongoose'
import { processDueNotifications } from './services/email.js'
import app from './app.js'

const port = Number(process.env.PORT) || 5000
const EMAIL_RETRY_INTERVAL_MS = 60_000

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must be set to at least 32 characters.')
  process.exit(1)
}

let retryWorkerBusy = false

async function runEmailRetryWorker() {
  if (retryWorkerBusy) return

  retryWorkerBusy = true

  try {
    if (mongoose.connection.readyState !== 1) {
      await connectDatabase()
    }
    const result = await processDueNotifications()
    if (result.processed > 0) {
      console.log(`Email retry worker processed ${result.processed} notification(s).`)
    }
  } catch (error) {
    console.error(`Email retry worker failed: ${error.message}`)
  } finally {
    retryWorkerBusy = false
  }
}

connectDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`ShopGenius API listening on ${port}`)
    })

    if (process.env.EMAIL_NOTIFICATIONS_ENABLED === 'true') {
      console.log('Automatic email retry worker enabled (every 60 seconds).')
      runEmailRetryWorker()
      setInterval(runEmailRetryWorker, EMAIL_RETRY_INTERVAL_MS).unref()
    }
  })
  .catch((error) => {
    console.error(`Unable to start API: ${error.message}`)
    process.exit(1)
  })
