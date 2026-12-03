import test from 'node:test'
import assert from 'node:assert/strict'
import { normaliseVariants } from '../routes/api.js'
import {
  applyVariantSkus,
  attributeCode,
  findDuplicateSkus,
  findDuplicateVariantSignatures,
  generateVariantCombinations,
  generateVariantSku,
  hasExpectedProductVariants,
  mergeVariantCombinations,
  productCode,
  variantSignature,
} from './variants.js'

test('productCode builds a stable prefix from the product name', () => {
  assert.equal(productCode('Classic Everyday Sneakers'), 'CES')
  assert.equal(productCode('Minimalist Smart Watch'), 'MSW')
  assert.equal(productCode('Premium Wireless Headphones'), 'PWH')
  assert.equal(productCode('Backpack'), 'BAC')
  assert.equal(productCode(''), 'PRD')
})

test('attributeCode maps known values and falls back to a short uppercase code', () => {
  assert.equal(attributeCode('Maroon'), 'MAR')
  assert.equal(attributeCode('Black'), 'BLK')
  assert.equal(attributeCode('Rose Gold'), 'RSG')
  assert.equal(attributeCode('Silver'), 'SLV')
  assert.equal(attributeCode('Metal'), 'MET')
  assert.equal(attributeCode('Bluetooth'), 'BT')
  assert.equal(attributeCode('Wired'), 'WD')
  assert.equal(attributeCode('Standard'), 'STD')
  assert.equal(attributeCode('ANC'), 'ANC')
  assert.equal(attributeCode('06'), '06')
  assert.equal(attributeCode('UK 9'), 'UK9')
})

test('generateVariantSku produces the documented SKU examples', () => {
  assert.equal(generateVariantSku('Classic Everyday Sneakers', { Color: 'Maroon', Size: '06' }, ['Color', 'Size']), 'CES-MAR-06')
  assert.equal(generateVariantSku('Classic Everyday Sneakers', { Color: 'Black', Size: '06' }, ['Color', 'Size']), 'CES-BLK-06')
  assert.equal(generateVariantSku('Minimalist Smart Watch', { Color: 'Black', 'Strap Type': 'Silicone' }, ['Color', 'Strap Type']), 'MSW-BLK-SIL')
  assert.equal(generateVariantSku('Minimalist Smart Watch', { Color: 'Silver', 'Strap Type': 'Silicone' }, ['Color', 'Strap Type']), 'MSW-SLV-SIL')
  assert.equal(generateVariantSku('Minimalist Smart Watch', { Color: 'Rose Gold', 'Strap Type': 'Metal' }, ['Color', 'Strap Type']), 'MSW-RSG-MET')
  assert.equal(generateVariantSku('Premium Wireless Headphones', { Color: 'Black', Connectivity: 'Bluetooth', 'Noise Cancellation': 'Standard' }, ['Color', 'Connectivity', 'Noise Cancellation']), 'PWH-BLK-BT-STD')
  assert.equal(generateVariantSku('Premium Wireless Headphones', { Color: 'White', Connectivity: 'Wired', 'Noise Cancellation': 'ANC' }, ['Color', 'Connectivity', 'Noise Cancellation']), 'PWH-WHT-WD-ANC')
})

test('generateVariantSku is order-independent for attribute lookup', () => {
  const attributes = { Size: '07', Color: 'White' }
  assert.equal(generateVariantSku('Classic Everyday Sneakers', attributes, ['Color', 'Size']), 'CES-WHT-07')
})

test('applyVariantSkus keeps existing SKUs stable and fills missing ones', () => {
  const existing = [
    { _id: 'a', sku: 'CES-BLK-06', attributes: { Color: 'Black', Size: '06' } },
    { _id: 'b', sku: 'CES-WHT-07', attributes: { Color: 'White', Size: '07' } },
  ]
  const incoming = [
    { attributes: { Color: 'Black', Size: '06' } },
    { attributes: { Color: 'White', Size: '07' } },
    { attributes: { Color: 'Maroon', Size: '08' } },
  ]
  const result = applyVariantSkus('Classic Everyday Sneakers', incoming, existing)
  assert.equal(result[0].sku, 'CES-BLK-06')
  assert.equal(result[1].sku, 'CES-WHT-07')
  assert.equal(result[2].sku, 'CES-MAR-08')
})

test('applyVariantSkus prefers an explicitly provided SKU', () => {
  const result = applyVariantSkus('Classic Everyday Sneakers', [{ sku: 'CUSTOM-1', attributes: { Color: 'Black', Size: '06' } }], [])
  assert.equal(result[0].sku, 'CUSTOM-1')
})

test('applyVariantSkus derives attribute order from the product when no history exists', () => {
  const variants = [
    { attributes: { Color: 'Black', Connectivity: 'Bluetooth', 'Noise Cancellation': 'ANC' } },
  ]
  const result = applyVariantSkus('Premium Wireless Headphones', variants, [])
  assert.equal(result[0].sku, 'PWH-BLK-BT-ANC')
})

test('editing a valid existing SKU preserves it', () => {
  const result = applyVariantSkus('Premium Wireless Headphones', [{
    sku: 'LEGACY-SKU',
    attributes: { 'Noise Cancellation': 'Standard', Connectivity: 'Wired', Color: 'Blue' },
  }], [{
    sku: 'LEGACY-SKU',
    attributes: { 'Noise Cancellation': 'Standard', Connectivity: 'Wired', Color: 'Blue' },
  }])
  assert.equal(result[0].sku, 'LEGACY-SKU')
})

test('required products accept only their exact supported combinations', () => {
  const sneakers = generateVariantCombinations([
    { name: 'Size', values: ['6', '7', '8', '9', '10'] },
    { name: 'Color', values: ['Maroon / Burgundy', 'Black', 'Navy Blue', 'Cream White'] },
  ]).map((attributes) => ({ attributes }))
  const watch = generateVariantCombinations([
    { name: 'Color', values: ['Black', 'Silver', 'Rose Gold', 'White'] },
    { name: 'Strap Type', values: ['Silicone', 'Metal'] },
  ]).map((attributes) => ({ attributes }))

  assert.equal(hasExpectedProductVariants('Classic Everyday Sneakers', sneakers), true)
  assert.equal(hasExpectedProductVariants('Classic Everyday Sneakers', sneakers.slice(1)), false)
  assert.equal(hasExpectedProductVariants('Minimalist Smart Watch', watch), true)
  assert.equal(hasExpectedProductVariants('Minimalist Smart Watch', [...watch, watch[0]]), false)
})

test('variantSignature is stable regardless of key order', () => {
  assert.equal(variantSignature({ Size: '06', Color: 'Black' }), variantSignature({ Color: 'black', Size: '06' }))
})

test('duplicate variant signatures are found regardless of key order and case', () => {
  const variants = [
    { attributes: { Color: 'Black', Size: '06' } },
    { attributes: { size: '06', color: 'black' } },
    { attributes: { Color: 'White', Size: '06' } },
  ]
  assert.equal(findDuplicateVariantSignatures(variants).length, 1)
  assert.deepEqual(findDuplicateVariantSignatures([variants[0], variants[2]]), [])
})

test('configured product attributes generate the requested unique combination counts', () => {
  const products = [
    {
      name: 'Classic Everyday Sneakers',
      attributes: [
        { name: 'Size', values: ['6', '7', '8', '9', '10'] },
        { name: 'Color', values: ['Maroon / Burgundy', 'Black', 'Navy Blue', 'Cream White'] },
      ],
      count: 20,
    },
    {
      name: 'Minimalist Smart Watch',
      attributes: [
        { name: 'Color', values: ['Black', 'Silver', 'Rose Gold', 'White'] },
        { name: 'Strap Type', values: ['Silicone', 'Metal'] },
      ],
      count: 8,
    },
    {
      name: 'Premium Wireless Headphones',
      attributes: [
        { name: 'Color', values: ['Black', 'White', 'Blue'] },
        { name: 'Connectivity', values: ['Bluetooth', 'Wired'] },
        { name: 'Noise Cancellation', values: ['Standard', 'ANC'] },
      ],
      count: 12,
    },
  ]

  for (const { name, attributes, count } of products) {
    const combinations = generateVariantCombinations(attributes)
    assert.equal(combinations.length, count, name)
    assert.equal(findDuplicateVariantSignatures(combinations.map((item) => ({ attributes: item }))).length, 0, name)
    const skus = applyVariantSkus(name, combinations.map((item) => ({ attributes: item }))).map((item) => item.sku)
    assert.equal(findDuplicateSkus(skus).length, 0, name)
  }
})

test('Premium Wireless Headphones generate the complete specified SKU set', () => {
  const combinations = generateVariantCombinations([
    { name: 'Color', values: ['Black', 'White', 'Blue'] },
    { name: 'Connectivity', values: ['Bluetooth', 'Wired'] },
    { name: 'Noise Cancellation', values: ['Standard', 'ANC'] },
  ])
  const skus = applyVariantSkus(
    'Premium Wireless Headphones',
    combinations.map((attributes) => ({ attributes })),
  ).map((variant) => variant.sku)

  assert.deepEqual(skus, [
    'PWH-BLK-BT-STD', 'PWH-BLK-BT-ANC', 'PWH-BLK-WD-STD', 'PWH-BLK-WD-ANC',
    'PWH-WHT-BT-STD', 'PWH-WHT-BT-ANC', 'PWH-WHT-WD-STD', 'PWH-WHT-WD-ANC',
    'PWH-BLU-BT-STD', 'PWH-BLU-BT-ANC', 'PWH-BLU-WD-STD', 'PWH-BLU-WD-ANC',
  ])
})

test('combination regeneration retains existing variant IDs, stock, and SKUs', () => {
  const existing = [{
    _id: 'existing-id',
    sku: 'CES-MAR-06',
    stock: 5,
    attributes: { Size: '6', Color: 'Maroon / Burgundy' },
  }]
  const combinations = generateVariantCombinations([
    { name: 'Size', values: ['6', '7'] },
    { name: 'Color', values: ['Maroon / Burgundy', 'Black'] },
  ])
  const generated = mergeVariantCombinations(combinations, existing)
  const repeated = mergeVariantCombinations(combinations, generated)

  assert.equal(generated.length, 4)
  assert.equal(repeated.length, 4)
  assert.equal(generated[0]._id, 'existing-id')
  assert.equal(generated[0].sku, 'CES-MAR-06')
  assert.equal(generated[0].stock, 5)
  assert.equal(findDuplicateVariantSignatures(repeated).length, 0)
})

test('variant normalization shares mapped images without changing stock or duplicating references', () => {
  const mappings = {
    colorImages: { Black: 'color-black' },
    connectivityImages: { Bluetooth: 'connectivity-bluetooth' },
    noiseCancellationImages: { Standard: 'noise-standard' },
  }
  const [variant] = normaliseVariants([{
    sku: 'PWH-BLK-BT-STD',
    attributes: { Color: 'Black', Connectivity: 'Bluetooth', 'Noise Cancellation': 'Standard' },
    stock: 2,
    images: ['color-black', 'variant-gallery', 'variant-gallery'],
  }], 'Sample Headphones', mappings)

  assert.equal(variant.stock, 2)
  assert.deepEqual(variant.images, ['color-black', 'connectivity-bluetooth', 'noise-standard', 'variant-gallery'])
  assert.equal(mappings.colorImages[variant.attributes.Color], 'color-black')
})

test('duplicate and malformed legacy SKUs are repaired with unique sneaker SKUs', () => {
  const attributes = [
    { Color: 'Maroon / Burgundy', Size: '6' },
    { Color: 'Maroon / Burgundy', Size: '7' },
    { Color: 'Black', Size: '6' },
  ]
  const result = applyVariantSkus('Classic Everyday Sneakers', attributes.map((item) => ({
    sku: '1899',
    attributes: item,
  })))

  assert.deepEqual(result.map((variant) => variant.sku), [
    'CES-MAR-06', 'CES-MAR-07', 'CES-BLK-06',
  ])
  assert.equal(findDuplicateSkus(result.map((variant) => variant.sku)).length, 0)
})

test('duplicate previously valid SKUs are regenerated after preserving the first', () => {
  const variants = [
    { sku: 'CES-BLK-06', attributes: { Color: 'Black', Size: '6' } },
    { sku: 'CES-BLK-06', attributes: { Color: 'Black', Size: '7' } },
  ]
  const result = applyVariantSkus('Classic Everyday Sneakers', variants)

  assert.deepEqual(result.map((variant) => variant.sku), ['CES-BLK-06', 'CES-BLK-07'])
})

test('findDuplicateSkus reports repeated SKUs', () => {
  assert.deepEqual(findDuplicateSkus(['A', 'B', 'A', 'C', 'B']), ['A', 'B'])
  assert.deepEqual(findDuplicateSkus(['A', 'B', 'C']), [])
})