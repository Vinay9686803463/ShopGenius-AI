import 'dotenv/config'
import { connectDatabase } from './config/db.js'
import app from './app.js'

const port = Number(process.env.PORT) || 5000
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) { console.error('JWT_SECRET must be set to at least 32 characters.'); process.exit(1) }
connectDatabase().then(() => app.listen(port, () => console.log(`ShopGenius API listening on ${port}`))).catch((error) => { console.error(`Unable to start API: ${error.message}`); process.exit(1) })
