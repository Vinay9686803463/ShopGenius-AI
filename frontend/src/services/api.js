const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api')

export class ApiError extends Error {
  constructor(message, status = 0, details = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

export async function api(path, options = {}) {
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
