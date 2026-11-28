import crypto from 'node:crypto'

export function validateCustomerRegistration({ name, email, password } = {}) {
  const cleanName = typeof name === 'string' ? name.trim() : ''
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  const validEmail = /^\S+@\S+\.\S+$/.test(cleanEmail) && cleanEmail.length <= 254
  const validPassword = typeof password === 'string' && password.length >= 8 && password.length <= 128
  return { valid: cleanName.length >= 2 && cleanName.length <= 80 && validEmail && validPassword, name: cleanName, email: cleanEmail }
}

export function parseQuantity(value) {
  const quantity = typeof value === 'number' ? value : Number(value)
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 20 ? quantity : null
}

export function calculateOrderTotals(subtotalPaise, discountPaise = 0) {
  if (!Number.isSafeInteger(subtotalPaise) || subtotalPaise < 0 || !Number.isSafeInteger(discountPaise) || discountPaise < 0 || discountPaise > subtotalPaise) {
    throw new TypeError('Order amounts must be valid non-negative integer paise values.')
  }
  const shippingPaise = subtotalPaise - discountPaise >= 199900 ? 0 : subtotalPaise === 0 ? 0 : 9900
  return { subtotalPaise, discountPaise, shippingPaise, totalPaise: subtotalPaise - discountPaise + shippingPaise, currency: 'INR' }
}

export function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  if (![orderId, paymentId, signature, secret].every((value) => typeof value === 'string' && value.length > 0)) return false
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest()
  const provided = Buffer.from(signature, 'hex')
  return expected.length === provided.length && crypto.timingSafeEqual(expected, provided)
}
