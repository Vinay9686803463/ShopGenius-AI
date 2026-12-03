import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyVariantSkus,
  buildAttributeImageEditors,
  cartesianProduct,
  generateSku,
  variantSignature,
} from './variants.js'

test('color image editors merge duplicate attributes and repeated color values', () => {
  const editors = buildAttributeImageEditors([
    { name: 'Color', valuesText: 'Maroon / Burgundy, Black, Navy Blue, Cream White' },
    { name: 'color', valuesText: 'cream white, Cream White' },
    { name: 'Size', valuesText: '6, 7, 8, 9, 10' },
  ])
  const colorEditor = editors.find((editor) => editor.field === 'colorImages')
  const sizeEditor = editors.find((editor) => editor.field === 'sizeImages')

  assert.equal(editors.filter((editor) => editor.field === 'colorImages').length, 1)
  assert.deepEqual(colorEditor.values, ['Maroon / Burgundy', 'Black', 'Navy Blue', 'Cream White'])
  assert.deepEqual(sizeEditor.values, ['6', '7', '8', '9', '10'])
})

test('smart-watch image editors expose four colors and two strap types', () => {
  const editors = buildAttributeImageEditors([
    { name: 'Color', valuesText: 'Black, Silver, Rose Gold, White' },
    { name: 'Strap Type', valuesText: 'Silicone, Metal' },
  ])
  assert.deepEqual(editors.find((editor) => editor.field === 'colorImages').values, [
    'Black', 'Silver', 'Rose Gold', 'White',
  ])
  assert.deepEqual(editors.find((editor) => editor.field === 'strapTypeImages').values, [
    'Silicone', 'Metal',
  ])
  assert.equal(editors.length, 2)
})

test('headphone image controls contain exactly three colors, two connections, and two noise options', () => {
  const editors = buildAttributeImageEditors([
    { name: 'Color', valuesText: 'Black, White, Blue' },
    { name: 'Connectivity', valuesText: 'Bluetooth, Wired' },
    { name: 'Noise Cancellation', valuesText: 'Standard, ANC' },
  ])
  assert.equal(editors.find((editor) => editor.field === 'colorImages').values.length, 3)
  assert.equal(editors.find((editor) => editor.field === 'connectivityImages').values.length, 2)
  assert.equal(editors.find((editor) => editor.field === 'noiseCancellationImages').values.length, 2)
  assert.equal(editors.length, 3)
})

test('sneaker combinations produce the expected 20 unique SKUs', () => {
  const attributes = [
    { name: 'Color', values: ['Maroon / Burgundy', 'Black', 'Navy Blue', 'Cream White'] },
    { name: 'Size', values: ['6', '7', '8', '9', '10'] },
  ]
  const combinations = cartesianProduct(attributes.map(({ name, values }) => values.map((value) => ({ [name]: value }))))
    .map((combination) => combination.reduce((result, item) => ({ ...result, ...item }), {}))
  const rows = applyVariantSkus(
    'Classic Everyday Sneakers',
    combinations.map((values) => ({ attributes: values, sku: '1899' })),
  )

  assert.equal(rows.length, 20)
  assert.equal(new Set(rows.map((row) => row.sku)).size, 20)
  assert.deepEqual(rows.map((row) => row.sku), [
    'CES-MAR-06', 'CES-MAR-07', 'CES-MAR-08', 'CES-MAR-09', 'CES-MAR-10',
    'CES-BLK-06', 'CES-BLK-07', 'CES-BLK-08', 'CES-BLK-09', 'CES-BLK-10',
    'CES-NAV-06', 'CES-NAV-07', 'CES-NAV-08', 'CES-NAV-09', 'CES-NAV-10',
    'CES-CRM-06', 'CES-CRM-07', 'CES-CRM-08', 'CES-CRM-09', 'CES-CRM-10',
  ])
})

test('valid existing SKUs remain stable and duplicate or malformed ones are repaired', () => {
  const existing = [
    { sku: 'CUSTOM-BLACK-6', attributes: { Color: 'Black', Size: '6' } },
    { sku: '1899', attributes: { Color: 'White', Size: '6' } },
  ]
  const rows = applyVariantSkus('Classic Everyday Sneakers', [
    { sku: '1899', attributes: { Size: '6', Color: 'Black' } },
    { sku: '1899', attributes: { Color: 'White', Size: '6' } },
  ], existing)

  assert.equal(rows[0].sku, 'CUSTOM-BLACK-6')
  assert.equal(rows[1].sku, 'CES-WHT-06')
  assert.equal(variantSignature(rows[0].attributes), variantSignature(existing[0].attributes))
})

test('generateSku is stable and zero-pads numeric sizes', () => {
  assert.equal(generateSku('Classic Everyday Sneakers', { Color: 'Maroon / Burgundy', Size: '6' }, ['Size', 'Color']), 'CES-MAR-06')
})
