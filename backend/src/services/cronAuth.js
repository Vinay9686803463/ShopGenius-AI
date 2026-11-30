import crypto from 'node:crypto'

export function isValidCronAuthorization(header, secret) {
  if (!secret || typeof header !== 'string' || !header) return false

  const expected = Buffer.from(`Bearer ${secret}`)
  const supplied = Buffer.from(header)

  return expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied)
}
