import test from 'node:test'
import assert from 'node:assert/strict'
import { isValidCronAuthorization } from './cronAuth.js'

const secret = 'test-cron-secret'

test('cron authorization accepts the exact bearer token', () => {
  assert.equal(isValidCronAuthorization(`Bearer ${secret}`, secret), true)
})

test('cron authorization rejects missing, malformed, and wrong tokens', () => {
  assert.equal(isValidCronAuthorization(undefined, secret), false)
  assert.equal(isValidCronAuthorization('', secret), false)
  assert.equal(isValidCronAuthorization(secret, secret), false)
  assert.equal(isValidCronAuthorization(`Bearer ${secret}x`, secret), false)
  assert.equal(isValidCronAuthorization('Bearer wrong', secret), false)
})

test('cron authorization rejects requests when no secret is configured', () => {
  assert.equal(isValidCronAuthorization(`Bearer ${secret}`, ''), false)
  assert.equal(isValidCronAuthorization(`Bearer ${secret}`, undefined), false)
})
