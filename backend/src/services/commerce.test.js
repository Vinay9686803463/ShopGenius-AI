import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { calculateOrderTotals, parseQuantity, validateCustomerRegistration, verifyRazorpaySignature } from './commerce.js'

test('registration validation normalizes the email and rejects weak credentials', () => {
  assert.deepEqual(validateCustomerRegistration({ name: ' Sam ', email: 'SAM@example.com ', password: 'password1' }), { valid: true, name: 'Sam', email: 'sam@example.com' })
  assert.equal(validateCustomerRegistration({ name: 'S', email: 'bad', password: '123' }).valid, false)
})

test('cart quantity validation only accepts whole quantities from 1 to 20', () => {
  assert.equal(parseQuantity('2'), 2)
  assert.equal(parseQuantity(0), null)
  assert.equal(parseQuantity(1.5), null)
  assert.equal(parseQuantity(21), null)
})

test('order totals stay in integer paise and apply free shipping after discounts', () => {
  assert.deepEqual(calculateOrderTotals(200000, 50000), { subtotalPaise: 200000, discountPaise: 50000, shippingPaise: 9900, totalPaise: 159900, currency: 'INR' })
  assert.equal(calculateOrderTotals(249900).shippingPaise, 0)
  assert.throws(() => calculateOrderTotals(100, 101), TypeError)
})

test('Razorpay HMAC signatures accept only the exact order and payment pair', () => {
  const secret = 'test_secret'
  const signature = crypto.createHmac('sha256', secret).update('order_1|pay_2').digest('hex')
  assert.equal(verifyRazorpaySignature('order_1', 'pay_2', signature, secret), true)
  assert.equal(verifyRazorpaySignature('order_1', 'pay_other', signature, secret), false)
  assert.equal(verifyRazorpaySignature('order_1', 'pay_2', 'bad', secret), false)
})
