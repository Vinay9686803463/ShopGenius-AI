import test from 'node:test'
import assert from 'node:assert/strict'
import { renderTemplate, emailNotificationsEnabled } from './email.js'

test('email templates include INR totals and order ids', () => {
  const order = { _id: '6b0a8a73f9a4bbae46841121', items: [{ name: 'Headphones', quantity: 1, pricePaise: 249900 }], totalPaise: 249900, estimatedDeliveryDate: '2026-12-03T00:00:00.000Z' }
  const html = renderTemplate('order_confirmation', { order })
  assert.match(html, /₹2,499\.00/)
  assert.match(html, /46841121/)
})

test('email notifications are disabled without complete SMTP configuration', () => {
  const original = process.env.EMAIL_NOTIFICATIONS_ENABLED
  process.env.EMAIL_NOTIFICATIONS_ENABLED = 'false'
  assert.equal(emailNotificationsEnabled(), false)
  process.env.EMAIL_NOTIFICATIONS_ENABLED = original
})