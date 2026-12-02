import 'dotenv/config'
import mongoose from 'mongoose'

process.env.EMAIL_NOTIFICATIONS_ENABLED = 'false'

const realUri = process.env.MONGODB_URI
const scratchUri = realUri.replace(/\/shopgenius(\?|$)/, '/shopgenius_verify_tmp$1')
if (scratchUri === realUri) throw new Error('scratch URI construction failed')

// ---- read-only snapshot of REAL database ----
const realConn = await mongoose.createConnection(realUri, { serverSelectionTimeoutMS: 15000, family: 4 }).asPromise()
const realDb = realConn.db
const realProduct = await realDb.collection('products').findOne({ name: /minimalist smart watch/i })
const realInventory = await realDb.collection('inventories').findOne({ product: realProduct._id })
const realCategory = await realDb.collection('categories').findOne({ _id: realProduct.category })
const snapshotBefore = JSON.parse(JSON.stringify({ product: realProduct, inventory: realInventory }))

// ---- scratch database ----
const scratchConn = await mongoose.createConnection(scratchUri, { serverSelectionTimeoutMS: 15000, family: 4 }).asPromise()
const scratchDb = scratchConn.db
await scratchDb.dropDatabase()
await scratchDb.collection('categories').insertOne({ ...realCategory })
await scratchDb.collection('products').insertOne({ ...realProduct })
await scratchDb.collection('inventories').insertOne({ ...realInventory })

// admin user in scratch
const bcrypt = (await import('bcryptjs')).default
const passwordHash = await bcrypt.hash('verify-password-123', 4)
await scratchDb.collection('users').insertOne({ name: 'Verify Admin', email: 'verify-admin@example.com', role: 'admin', passwordHash, createdAt: new Date(), updatedAt: new Date() })

// close connections before app opens its own; point app at scratch
await scratchConn.close()
await realConn.close()
process.env.MONGODB_URI = scratchUri
process.env.JWT_SECRET = process.env.JWT_SECRET || 'verify-secret-verify-secret-verify-secret'

const { app } = await import('./src/app.js')
const server = await new Promise((resolve) => { const s = app.listen(5599, () => resolve(s)) })
const base = 'http://127.0.0.1:5599/api'
const productId = realProduct._id.toString()

const results = []
const check = (label, cond, extra='') => { results.push([label, cond, extra]); if (!cond) process.exitCode = 1 }

// login
const loginRes = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'verify-admin@example.com', password: 'verify-password-123' }) })
const cookie = loginRes.headers.get('set-cookie')?.split(';')[0] || ''
check('admin login', loginRes.status === 200 && !!cookie, `status=${loginRes.status}`)
const authHeaders = { 'Content-Type': 'application/json', Cookie: cookie }

const getProduct = async () => { const r = await fetch(`${base}/products/${productId}`); const j = await r.json(); if (!r.ok || !j.product) { console.log('GET product failed', r.status, JSON.stringify(j)); throw new Error('getProduct'); } return j.product }

const stripVolatile = (p) => JSON.parse(JSON.stringify(p, (k, v) => (k === 'updatedAt' || k === '__v' ? undefined : v)))
const origPublic = stripVolatile(await getProduct())
const origVariants = stripVolatile(origPublic.variants || [])

// helper to capture DB doc
async function readDbDoc() {
  const c = await mongoose.createConnection(scratchUri, { serverSelectionTimeoutMS: 15000, family: 4 }).asPromise()
  const doc = await c.db.collection('products').findOne({ _id: realProduct._id })
  const inv = await c.db.collection('inventories').findOne({ product: realProduct._id })
  await c.close()
  return { doc, inv }
}

// ============ 1. PUT colorImages only; strapTypeImages untouched ============
let res = await fetch(`${base}/products/${productId}`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ colorImages: { Black: 'https://example.test/black.jpg', Silver: 'https://example.test/silver.jpg', 'Rose Gold': 'https://example.test/rosegold.jpg', White: 'https://example.test/white.jpg' } }) })
check('PUT colorImages only -> 200', res.status === 200, `status=${res.status}`)
let p = await getProduct()
check('colorImages saved (4 keys)', Object.keys(p.colorImages || {}).length === 4 && p.colorImages.Black === 'https://example.test/black.jpg', JSON.stringify(p.colorImages))
check('strapTypeImages untouched after colorImages save', JSON.stringify(p.strapTypeImages || {}) === '{}', JSON.stringify(p.strapTypeImages))

// ============ 2. PUT strapTypeImages only; colorImages preserved ============
res = await fetch(`${base}/products/${productId}`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ strapTypeImages: { Silicone: 'https://example.test/silicone.jpg', Metal: 'https://example.test/metal.jpg' } }) })
check('PUT strapTypeImages only -> 200', res.status === 200, `status=${res.status}`)
p = await getProduct()
check('strapTypeImages saved (2 keys)', p.strapTypeImages?.Silicone === 'https://example.test/silicone.jpg' && p.strapTypeImages?.Metal === 'https://example.test/metal.jpg', JSON.stringify(p.strapTypeImages))
check('colorImages preserved after strapTypeImages save', Object.keys(p.colorImages || {}).length === 4 && p.colorImages['Rose Gold'] === 'https://example.test/rosegold.jpg', JSON.stringify(p.colorImages))

// ============ 3. Admin-style full payload (what AdminWorkspace sends) ============
// Rebuild exactly what AdminWorkspace.submitProduct would send for this product, untouched form.
const price = p.pricePaise / 100
const adminVariants = (p.variants || []).map((row) => ({
  _id: row._id || undefined,
  sku: row.sku,
  name: Object.values(row.attributes || {}).join(' / '),
  attributes: row.attributes,
  pricePaise: row.pricePaise != null ? row.pricePaise : Math.round(price * 100),
  compareAtPaise: row.compareAtPaise != null ? row.compareAtPaise : undefined,
  stock: Number(row.stock || 0),
  images: row.images || [],
  active: row.active !== false,
}))
const adminPayload = {
  name: p.name, brand: p.brand || '', categoryName: p.categoryName, description: p.description || '',
  pricePaise: p.pricePaise, compareAtPaise: p.compareAtPaise != null ? p.compareAtPaise : undefined,
  stock: p.stock, images: p.images || [], active: p.active, specifications: p.specifications || {},
  variants: adminVariants,
  colorImages: p.colorImages || {}, sizeImages: p.sizeImages || {}, capacityImages: p.capacityImages || {},
  frameColorImages: p.frameColorImages || {}, lensColorImages: p.lensColorImages || {}, strapTypeImages: p.strapTypeImages || {},
}
res = await fetch(`${base}/products/${productId}`, { method: 'PUT', headers: authHeaders, body: JSON.stringify(adminPayload) })
check('admin-style full PUT -> 200', res.status === 200, `status=${res.status} ${await res.text().catch(()=>'')}`)

// ============ 4. verify data preservation in DB ============
const { doc, inv } = await readDbDoc()
const after = stripVolatile(JSON.parse(JSON.stringify(doc)))
const afterVariants = stripVolatile(after.variants || [])
check('8 variants preserved', afterVariants.length === 8, `count=${afterVariants.length}`)
check('variants byte-identical (id, sku, name, attributes, price, compareAt, stock, images, active)', JSON.stringify(afterVariants) === JSON.stringify(origVariants), JSON.stringify(afterVariants.slice(0,1)))
const stocksAfter = afterVariants.map((v) => v.stock).sort((a, b) => a - b)
check('stock distribution unchanged', JSON.stringify(stocksAfter) === JSON.stringify(origVariants.map((v) => v.stock).sort((a, b) => a - b)), JSON.stringify(stocksAfter))
check('variant total stock = 15', afterVariants.reduce((s, v) => s + (v.stock || 0), 0) === 15)
check('pricePaise unchanged', after.pricePaise === snapshotBefore.product.pricePaise, `${after.pricePaise}`)
check('compareAtPaise unchanged', after.compareAtPaise === snapshotBefore.product.compareAtPaise, `${after.compareAtPaise}`)
check('description unchanged', after.description === snapshotBefore.product.description)
check('SKUs unchanged', JSON.stringify(afterVariants.map((v) => v.sku)) === JSON.stringify(origVariants.map((v) => v.sku)))
check('name/brand/category unchanged', after.name === snapshotBefore.product.name && after.brand === snapshotBefore.product.brand && after.categoryName === snapshotBefore.product.categoryName)
check('images unchanged', JSON.stringify(after.images) === JSON.stringify(snapshotBefore.product.images))
check('colorImages still present', (after.colorImages?.Black) === 'https://example.test/black.jpg')
check('strapTypeImages still present', after.strapTypeImages?.Metal === 'https://example.test/metal.jpg')
check('inventory quantity=15 reserved unchanged', inv.quantity === 15 && inv.reserved === snapshotBefore.inventory.reserved, `qty=${inv.quantity} reserved=${inv.reserved}`)

// ============ 5. real database untouched ============
const realConn2 = await mongoose.createConnection(realUri, { serverSelectionTimeoutMS: 15000, family: 4 }).asPromise()
const realAfter = await realConn2.db.collection('products').findOne({ name: /minimalist smart watch/i })
const realInvAfter = await realConn2.db.collection('inventories').findOne({ product: realProduct._id })
await realConn2.close()
const snapshotAfter = JSON.parse(JSON.stringify({ product: realAfter, inventory: realInvAfter }))
check('REAL database unchanged', JSON.stringify(snapshotAfter) === JSON.stringify(snapshotBefore))

// cleanup scratch
const cleanup = await mongoose.createConnection(scratchUri, { serverSelectionTimeoutMS: 15000, family: 4 }).asPromise()
await cleanup.db.dropDatabase()
await cleanup.close()

server.close()
await mongoose.disconnect()

console.log('\n===== VERIFICATION RESULTS =====')
for (const [label, ok, extra] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? `   [${extra}]` : ''}`)
console.log(`\n${results.filter((r) => r[1]).length}/${results.length} checks passed`)
