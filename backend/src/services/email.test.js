import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_ATTEMPTS,
  RETRY_DELAYS,
  emailNotificationsEnabled,
  processDueNotifications,
  renderTemplate,
  retryDelayMs
} from './email.js'

const order = {
  _id: '6b0a8a73f9a4bbae46841121',
  items: [{ name: 'Headphones', quantity: 1, pricePaise: 249900 }],
  totalPaise: 249900,
  estimatedDeliveryDate: '2026-12-03T00:00:00.000Z'
}

test('email templates include INR totals and order ids', () => {
  const html = renderTemplate('order_confirmation', { order })
  assert.match(html, /₹2,499\.00/)
  assert.match(html, /46841121/)
})

test('every order lifecycle template renders its customer-facing content', () => {
  const cases = {
    payment_confirmation: /Payment confirmed/,
    order_processing: /being prepared/,
    order_shipped: /has been shipped/,
    out_for_delivery: /out for delivery/,
    order_delivered: /has been delivered/,
    order_cancelled: /has been cancelled/,
    return_approved: /has been approved/,
    return_rejected: /was rejected/,
    refund_confirmed: /Refund confirmed/,
    replacement_dispatched: /has been dispatched/,
    replacement_completed: /is complete/
  }

  for (const [template, pattern] of Object.entries(cases)) {
    const html = renderTemplate(template, { order, amountPaise: 249900 })
    assert.match(html, pattern, `${template} should render its subject`)
    assert.match(html, /46841121/, `${template} should include the order number`)
  }
})

test('retry delays increase and stop after the sixth attempt', () => {
  assert.equal(MAX_ATTEMPTS, 6)
  assert.deepEqual(RETRY_DELAYS, [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000, 6 * 60 * 60_000])
  assert.equal(retryDelayMs(1), 60_000)
  assert.equal(retryDelayMs(2), 5 * 60_000)
  assert.equal(retryDelayMs(3), 15 * 60_000)
  assert.equal(retryDelayMs(4), 60 * 60_000)
  assert.equal(retryDelayMs(5), 6 * 60 * 60_000)
  assert.equal(retryDelayMs(6), null)
  assert.equal(retryDelayMs(0), null)
})

test('email notifications require Brevo API key and sender configuration', () => {
  const keys = [
    'EMAIL_NOTIFICATIONS_ENABLED',
    'BREVO_API_KEY',
    'EMAIL_FROM'
  ]
  const original = Object.fromEntries(
    keys.map((key) => [key, process.env[key]])
  )

  try {
    process.env.EMAIL_NOTIFICATIONS_ENABLED = 'true'
    process.env.BREVO_API_KEY = 'test-brevo-key'
    process.env.EMAIL_FROM = 'test@example.com'

    assert.equal(emailNotificationsEnabled(), true)

    delete process.env.BREVO_API_KEY
    assert.equal(emailNotificationsEnabled(), false)

    process.env.BREVO_API_KEY = 'test-brevo-key'
    delete process.env.EMAIL_FROM
    assert.equal(emailNotificationsEnabled(), false)

    process.env.EMAIL_FROM = 'test@example.com'
    process.env.EMAIL_NOTIFICATIONS_ENABLED = 'false'
    assert.equal(emailNotificationsEnabled(), false)
  } finally {
    for (const key of keys) {
      if (original[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = original[key]
      }
    }
  }
})

test('cron processing is a no-op when email notifications are disabled', async () => {
  const original = process.env.EMAIL_NOTIFICATIONS_ENABLED
  process.env.EMAIL_NOTIFICATIONS_ENABLED = 'false'
  assert.deepEqual(await processDueNotifications(), { processed: 0, skipped: true })
  process.env.EMAIL_NOTIFICATIONS_ENABLED = original
})
