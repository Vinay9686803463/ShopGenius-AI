const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api')
const pendingGets = new Map()

export class ApiError extends Error {
  constructor(message, status = 0, details = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

export async function api(path, options = {}) {
  if ((options.method || 'GET').toUpperCase() === 'GET') {
    const authorization = options.headers?.Authorization || options.headers?.authorization || ''
    const key = `${API_BASE}${path}|${authorization}`
    if (pendingGets.has(key)) return pendingGets.get(key)
    const request = requestApi(path, options).finally(() => {
      if (pendingGets.get(key) === request) pendingGets.delete(key)
    })
    pendingGets.set(key, request)
    return request
  }
  return requestApi(path, options)
}

async function requestApi(path, options) {
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      ...options,
      headers: { ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
    })
  } catch {
    throw new ApiError('Cannot reach ShopGenius right now. Check that the backend is running.')
  }
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(data.message || 'Something went wrong. Please try again.', response.status, data)
  return data
}

export function productImageUrl(url, width = 520) {
  if (typeof url !== 'string') return url
  return url.replace(/(https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)([^?#]*)([?#].*)?/, (match, prefix, path, suffix = '') => {
    const [first, ...remaining] = path.split('/')
    const isTransform = /(?:^|,)(?:w_\d+|f_auto|q_auto|c_[a-z]+)/.test(first)
    const transforms = isTransform ? first.split(',').filter((part) => !/^w_\d+$/.test(part)) : []
    if (!transforms.some((part) => /^f_/.test(part))) transforms.push('f_auto')
    if (!transforms.some((part) => /^q_/.test(part))) transforms.push('q_auto')
    if (!transforms.some((part) => /^c_/.test(part))) transforms.push('c_limit')
    transforms.push(`w_${width}`)
    return `${prefix}${transforms.join(',')}/${isTransform ? remaining.join('/') : path}${suffix}`
  })
}

export const jsonBody = (value) => JSON.stringify(value)
export const money = (amount) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(amount)

export function normalizeProduct(product) {
  if (!product) return null
  const id = String(product._id || product.id)
  return {
    ...product,
    id,
    category: product.categoryName || product.category || 'Everyday',
    price: Number(product.price ?? (product.pricePaise != null ? product.pricePaise / 100 : 0)),
    originalPrice: Number(product.compareAtPrice ?? (product.compareAtPaise != null ? product.compareAtPaise / 100 : product.pricePaise != null ? product.pricePaise / 100 : product.price ?? 0)),
    rating: Number(product.rating || 0),
    reviews: Number(product.reviewCount ?? product.reviews ?? 0),
    stock: Number(product.stock ?? 0),
  }
}

export function normalizeCart(cart) {
  return (cart?.items || []).filter((item) => item.product).map((item) => ({
    ...normalizeProduct(item.product),
    lineId: item._id,
    qty: item.quantity,
    variant: item.variant || '',
  }))
}
