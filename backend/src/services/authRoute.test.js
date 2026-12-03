import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import cookieParser from 'cookie-parser'
import { once } from 'node:events'
import api from '../routes/api.js'

test('anonymous session introspection succeeds while private routes stay protected', async (t) => {
  const app = express()
  app.use(express.json())
  app.use(cookieParser())
  app.use('/api', api)

  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())))

  const baseUrl = `http://127.0.0.1:${server.address().port}/api`
  const session = await fetch(`${baseUrl}/auth/me`)
  assert.equal(session.status, 200)
  assert.deepEqual(await session.json(), { user: null })

  const staleSession = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: 'Bearer expired-or-invalid-token' },
  })
  assert.equal(staleSession.status, 200)
  assert.deepEqual(await staleSession.json(), { user: null })

  const profileUpdate = await fetch(`${baseUrl}/auth/me`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Guest' }),
  })
  assert.equal(profileUpdate.status, 401)
  assert.equal((await fetch(`${baseUrl}/cart`)).status, 401)
  assert.equal((await fetch(`${baseUrl}/admin/dashboard`)).status, 401)
})
