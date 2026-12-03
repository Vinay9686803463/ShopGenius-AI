const ATTRIBUTE_CODES = {
  black: 'BLK',
  white: 'WHT',
  blue: 'BLU',
  maroon: 'MAR',
  'maroon burgundy': 'MAR',
  burgundy: 'MAR',
  brown: 'BRN',
  green: 'GRN',
  red: 'RED',
  yellow: 'YLW',
  gray: 'GRY',
  grey: 'GRY',
  silver: 'SLV',
  gold: 'GLD',
  'rose gold': 'RSG',
  rose: 'RSG',
  pink: 'PNK',
  purple: 'PRP',
  orange: 'ORG',
  beige: 'BGE',
  navy: 'NAV',
  'navy blue': 'NAV',
  teal: 'TEA',
  olive: 'OLV',
  charcoal: 'CHR',
  stone: 'STN',
  sage: 'SGE',
  amber: 'AMB',
  walnut: 'WAL',
  cream: 'CRM',
  'cream white': 'CRM',
  ivory: 'IVY',
  copper: 'CPR',
  metal: 'MET',
  metallic: 'MET',
  steel: 'STL',
  leather: 'LTH',
  silicone: 'SIL',
  nylon: 'NYL',
  rubber: 'RBR',
  canvas: 'CNV',
  fabric: 'FAB',
  mesh: 'MSH',
  wood: 'WOD',
  wooden: 'WOD',
  bluetooth: 'BT',
  'bluetooth 5 0': 'BT',
  'bluetooth 5 3': 'BT',
  wired: 'WD',
  wireless: 'WL',
  standard: 'STD',
  anc: 'ANC',
  'active noise cancellation': 'ANC',
  passive: 'PSV',
}

const ATTRIBUTE_IMAGE_FIELDS = [
  [/frame.*color/i, 'frameColorImages'],
  [/lens.*color/i, 'lensColorImages'],
  [/color/i, 'colorImages'],
  [/connectivity/i, 'connectivityImages'],
  [/noise/i, 'noiseCancellationImages'],
  [/size/i, 'sizeImages'],
  [/capacity/i, 'capacityImages'],
  [/strap/i, 'strapTypeImages'],
]

function normalizedText(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function normalizedSku(value) {
  return String(value ?? '').trim().toUpperCase()
}

export function attributesToObject(attributes) {
  if (!attributes) return {}
  if (attributes instanceof Map) return Object.fromEntries(attributes)
  return typeof attributes === 'object' && !Array.isArray(attributes) ? attributes : {}
}

export function productCode(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 1) {
    const letters = words[0].replace(/[^a-z0-9]/gi, '').toUpperCase()
    return letters.slice(0, 3) || 'PRD'
  }
  const initials = words.slice(0, 4)
    .map((word) => word.toUpperCase().replace(/[^A-Z0-9]/g, '')[0] || '')
    .join('')
  return initials || 'PRD'
}

export function attributeCode(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return 'NA'
  const key = normalizedText(raw)
  if (ATTRIBUTE_CODES[key]) return ATTRIBUTE_CODES[key]
  if (/^\d+$/.test(raw)) return raw.padStart(2, '0').slice(-2)
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (!cleaned) return 'NA'
  return cleaned.length <= 3 ? cleaned : cleaned.slice(0, 3)
}

export function attributeOrder(variants) {
  const order = []
  const seen = new Set()
  for (const variant of variants || []) {
    for (const key of Object.keys(attributesToObject(variant.attributes))) {
      const trimmed = String(key).trim()
      const normalized = normalizedText(trimmed)
      if (trimmed && !seen.has(normalized)) {
        seen.add(normalized)
        order.push(trimmed)
      }
    }
  }
  return order
}

export function canonicalAttributeOrder(order) {
  const rank = (name) => {
    const key = normalizedText(name)
    if (key === 'color') return 0
    if (key === 'strap type' || key === 'strap') return 1
    if (key === 'size' || key === 'shoe size') return 2
    if (key === 'connectivity') return 3
    if (key === 'noise cancellation') return 4
    return 5
  }
  return [...(order || [])].sort((a, b) => rank(a) - rank(b))
}

export function generateVariantSku(productName, attributes, order) {
  const attrs = attributesToObject(attributes)
  const attributeNames = new Map(Object.keys(attrs).map((key) => [normalizedText(key), key]))
  const codes = canonicalAttributeOrder(order || []).map((name) => {
    const match = attributeNames.get(normalizedText(name))
    return attributeCode(match ? attrs[match] : '')
  })
  return [productCode(productName), ...codes].join('-')
}

export function isValidVariantSku(sku) {
  return /^[A-Z0-9]+(?:-[A-Z0-9]+)+$/i.test(String(sku ?? '').trim())
}

export function variantSignature(attributes) {
  const normalized = Object.entries(attributesToObject(attributes))
    .map(([key, value]) => [normalizedText(key), normalizedText(value)])
    .filter(([key]) => key)
    .sort(([left], [right]) => left.localeCompare(right))
  return normalized.map(([key, value]) => `${key}=${value}`).join('|')
}

export function findDuplicateSkus(skus) {
  const seen = new Set()
  const duplicates = new Set()
  for (const sku of skus || []) {
    if (!sku) continue
    const key = normalizedSku(sku)
    if (seen.has(key)) duplicates.add(sku)
    seen.add(key)
  }
  return [...duplicates]
}

export function findDuplicateVariantSignatures(variants) {
  const seen = new Set()
  const duplicates = new Set()
  for (const variant of variants || []) {
    const signature = variantSignature(variant?.attributes)
    if (seen.has(signature)) duplicates.add(signature)
    seen.add(signature)
  }
  return [...duplicates]
}

export function applyVariantSkus(productName, variants, existingVariants = [], reservedSkus = []) {
  const list = Array.isArray(variants) ? variants : []
  const previous = Array.isArray(existingVariants) ? existingVariants : []
  const existingBySignature = new Map()
  for (const existing of previous) {
    const signature = variantSignature(existing.attributes)
    if (signature && !existingBySignature.has(signature)) existingBySignature.set(signature, existing)
  }
  const order = canonicalAttributeOrder(attributeOrder(previous.length ? previous : list))
  const candidates = list.map((variant) => {
    const existing = existingBySignature.get(variantSignature(variant.attributes))
    const existingSku = String(existing?.sku ?? '').trim()
    const providedSku = String(variant.sku ?? '').trim()
    return isValidVariantSku(existingSku) ? existingSku : providedSku
  })
  const used = new Set((reservedSkus || []).filter(Boolean).map(normalizedSku))
  const preservedSkus = candidates.map((candidate) => {
    const key = normalizedSku(candidate)
    if (!isValidVariantSku(candidate) || used.has(key)) return ''
    used.add(key)
    return candidate
  })

  return list.map((variant, index) => {
    if (preservedSkus[index]) return { ...variant, sku: preservedSkus[index] }

    const baseSku = generateVariantSku(productName, variant.attributes, order)
    let sku = baseSku
    let suffix = 2
    while (used.has(normalizedSku(sku))) {
      sku = `${baseSku}-${suffix}`
      suffix += 1
    }
    used.add(normalizedSku(sku))
    return { ...variant, sku }
  })
}

export function cartesianProduct(lists) {
  return lists.reduce((combinations, values) => combinations.flatMap((combination) =>
    values.map((value) => [...combination, value])), [[]])
}

export function parseValues(valuesText) {
  return [...new Map(String(valuesText || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => [normalizedText(value), value])).values()]
}

export function generateVariantCombinations(definitions) {
  const attributes = (definitions || []).map(({ name, values }) => ({
    name: String(name || '').trim(),
    values: [...new Map((values || [])
      .map((value) => String(value || '').trim())
      .filter(Boolean)
      .map((value) => [normalizedText(value), value])).values()],
  }))

  const seenNames = new Set()
  for (const attribute of attributes) {
    const key = normalizedText(attribute.name)
    if (!key) throw new TypeError('Every variant attribute needs a name.')
    if (seenNames.has(key)) throw new TypeError(`The variant attribute "${attribute.name}" is repeated.`)
    seenNames.add(key)
  }
  if (!attributes.length || attributes.some(({ values }) => !values.length)) return []

  return cartesianProduct(attributes.map(({ name, values }) =>
    values.map((value) => ({ name, value })))).map((combination) =>
    Object.fromEntries(combination.map(({ name, value }) => [name, value])))
}

export function mergeVariantCombinations(combinations, existingVariants = []) {
  const existingBySignature = new Map()
  for (const variant of existingVariants || []) {
    const signature = variantSignature(variant.attributes)
    if (signature && !existingBySignature.has(signature)) existingBySignature.set(signature, variant)
  }

  const merged = []
  const seen = new Set()
  for (const attributes of combinations || []) {
    const signature = variantSignature(attributes)
    if (!signature || seen.has(signature)) continue
    seen.add(signature)
    const existing = existingBySignature.get(signature)
    merged.push(existing ? { ...existing, attributes } : { attributes })
  }

  for (const variant of existingVariants || []) {
    const signature = variantSignature(variant.attributes)
    if (signature && !seen.has(signature)) {
      seen.add(signature)
      merged.push(variant)
    }
  }

  return merged
}

export function expectedVariantDefinitions(productName) {
  const name = normalizedText(productName)
  if (name === 'classic everyday sneakers') {
    return [
      { name: 'Size', values: ['6', '7', '8', '9', '10'] },
      { name: 'Color', values: ['Maroon / Burgundy', 'Black', 'Navy Blue', 'Cream White'] },
    ]
  }
  if (name === 'minimalist smart watch') {
    return [
      { name: 'Color', values: ['Black', 'Silver', 'Rose Gold', 'White'] },
      { name: 'Strap Type', values: ['Silicone', 'Metal'] },
    ]
  }
  return null
}

export function hasExpectedPremiumHeadphoneVariants(productName, variants) {
  if (normalizedText(productName) !== 'premium wireless headphones') return true

  const expected = new Set(generateVariantCombinations([
    { name: 'Color', values: ['Black', 'White', 'Blue'] },
    { name: 'Connectivity', values: ['Bluetooth', 'Wired'] },
    { name: 'Noise Cancellation', values: ['Standard', 'ANC'] },
  ]).map(variantSignature))
  const actual = (Array.isArray(variants) ? variants : [])
    .map((variant) => variantSignature(variant?.attributes))
  return actual.length === expected.size
    && new Set(actual).size === expected.size
    && actual.every((signature) => expected.has(signature))
}

export function hasExpectedProductVariants(productName, variants) {
  const definitions = expectedVariantDefinitions(productName)
  if (!definitions) return hasExpectedPremiumHeadphoneVariants(productName, variants)

  const expected = new Set(generateVariantCombinations(definitions).map(variantSignature))
  const actual = (Array.isArray(variants) ? variants : [])
    .map((variant) => variantSignature(variant?.attributes))
  return actual.length === expected.size
    && new Set(actual).size === expected.size
    && actual.every((signature) => expected.has(signature))
}

export function attributeValues(attributes, matcher) {
  const matches = (attributes || []).filter((item) => {
    const name = String(item.name || '').trim()
    return matcher instanceof RegExp ? matcher.test(name) : normalizedText(name) === normalizedText(matcher)
  })
  return [...new Map(matches.flatMap((attribute) => parseValues(attribute.valuesText))
    .map((value) => [normalizedText(value), value])).values()]
}

export function imageFieldForAttribute(name) {
  const value = String(name || '').trim()
  if (!value) return null
  return ATTRIBUTE_IMAGE_FIELDS.find(([pattern]) => pattern.test(value))?.[1] || null
}

export function buildAttributeImageEditors(attributes) {
  const editors = new Map()
  for (const attribute of attributes || []) {
    const name = String(attribute.name || '').trim()
    const field = imageFieldForAttribute(name)
    if (!field) continue
    const values = parseValues(attribute.valuesText)
    if (!values.length) continue
    if (!editors.has(field)) editors.set(field, { name, field, values: new Map() })
    const editor = editors.get(field)
    for (const value of values) {
      const key = normalizedText(value)
      if (key && !editor.values.has(key)) editor.values.set(key, value)
    }
  }
  return [...editors.values()].map(({ values, ...editor }) => ({
    ...editor,
    values: [...values.values()],
  }))
}

export function findMappedImage(mapping, value) {
  if (!mapping || typeof mapping !== 'object' || !value) return null
  const key = Object.keys(mapping).find((item) => normalizedText(item) === normalizedText(value))
  return key ? mapping[key] : null
}

export function selectedColorValue(attributes) {
  return Object.entries(attributesToObject(attributes))
    .find(([key]) => /color/i.test(key) && !/frame|lens/i.test(key))?.[1] || ''
}
