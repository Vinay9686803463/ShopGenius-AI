import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './authStore'
import { api, jsonBody, normalizeCart, normalizeProduct } from '../services/api'

const CART_KEY = 'shopgenius-cart'
let currentUserRequest

function getCurrentUser() {
  if (!currentUserRequest) {
    currentUserRequest = api('/auth/me').finally(() => {
      currentUserRequest = null
    })
  }
  return currentUserRequest
}

function guestCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]').map((item) => ({ ...item, id: String(item.id), qty: Math.max(1, Number(item.qty) || 1) })) } catch { return [] }
}
function storeGuestCart(cart) { localStorage.setItem(CART_KEY, JSON.stringify(cart)) }

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [cart, setCart] = useState(guestCart)
  const [authReady, setAuthReady] = useState(false)

  const reloadServerCart = useCallback(async () => {
    const data = await api('/cart')
    const next = [...normalizeCart(data.cart), ...guestCart()]
    setCart(next)
    return next
  }, [])

  useEffect(() => {
    let alive = true
    getCurrentUser().then(async ({ user: currentUser }) => {
      if (!currentUser) return
      if (!alive) return
      setUser(currentUser)
      const saved = guestCart()
      if (saved.length) {
        try {
          const result = await api('/cart/merge', { method: 'POST', body: jsonBody({ items: saved.map((item) => ({ productId: /^[a-f\d]{24}$/i.test(item.id) ? item.id : undefined, name: item.name, quantity: item.qty })) }) })
          const skipped = new Set(result.skipped || [])
          storeGuestCart(saved.filter((item) => skipped.has(item.name)))
        } catch { /* Keep the local cart available if server sync is temporarily unavailable. */ }
      }
      if (alive) await reloadServerCart().catch(() => {})
    }).catch(() => {}).finally(() => { if (alive) setAuthReady(true) })
    return () => { alive = false }
  }, [reloadServerCart])

  const syncAuth = useCallback(async (path, payload) => {
    const { user: currentUser } = await api(path, { method: 'POST', body: jsonBody(payload) })
    setUser(currentUser)
    const saved = guestCart()
    if (saved.length) {
      const items = saved.map((item) => ({ productId: /^[a-f\d]{24}$/i.test(item.id) ? item.id : undefined, name: item.name, quantity: item.qty, variant: item.variant || '' }))
      try {
        const result = await api('/cart/merge', { method: 'POST', body: jsonBody({ items }) })
        const skipped = new Set(result.skipped || [])
        storeGuestCart(saved.filter((item) => skipped.has(item.name)))
      } catch { storeGuestCart(saved) }
    }
    const data = await api('/cart')
    const next = [...normalizeCart(data.cart), ...guestCart()]
    setCart(next)
    setAuthReady(true)
    return currentUser
  }, [])

  const login = useCallback((payload) => syncAuth('/auth/login', payload), [syncAuth])
  const register = useCallback((payload) => syncAuth('/auth/register', payload), [syncAuth])
  const logout = useCallback(async () => {
    try { await api('/auth/logout', { method: 'POST' }) } finally {
      setUser(null)
      setCart(guestCart())
    }
  }, [])

  const addProduct = useCallback(async (rawProduct, quantity = 1, variant = null) => {
    const product = normalizeProduct(rawProduct)
    const qty = Math.max(1, Number(quantity) || 1)
    if (user && /^[a-f\d]{24}$/i.test(product.id)) {
      const payload = { productId: product.id, quantity: qty }
      if (variant && typeof variant === 'object') {
        if (variant.id) payload.variantId = variant.id
        if (variant.attributes) payload.selectedOptions = variant.attributes
      } else if (typeof variant === 'string' && variant) payload.variant = variant
      const data = await api('/cart', { method: 'POST', body: jsonBody(payload) })
      setCart([...normalizeCart(data.cart), ...guestCart()])
      return
    }
    setCart((current) => {
      const next = current.some((item) => item.id === product.id && JSON.stringify(item.variant || '') === JSON.stringify(variant || ''))
        ? current.map((item) => item.id === product.id && JSON.stringify(item.variant || '') === JSON.stringify(variant || '') ? { ...item, qty: item.qty + qty } : item)
        : [...current, { ...product, qty, variant: variant || '' }]
      storeGuestCart(next.filter((item) => !item.lineId))
      return next
    })
  }, [user])

  const updateQuantity = useCallback(async (item, quantity) => {
    if (user && item.lineId) {
      const data = await api(`/cart/${item.lineId}`, { method: 'PUT', body: jsonBody({ quantity }) })
      setCart([...normalizeCart(data.cart), ...guestCart()])
      return
    }
    setCart((current) => { const next = current.map((product) => product.id === item.id ? { ...product, qty: quantity } : product); storeGuestCart(next.filter((product) => !product.lineId)); return next })
  }, [user])

  const removeProduct = useCallback(async (item) => {
    if (user && item.lineId) {
      const data = await api(`/cart/${item.lineId}`, { method: 'DELETE' })
      setCart([...normalizeCart(data.cart), ...guestCart()])
      return
    }
    setCart((current) => { const next = current.filter((product) => product.id !== item.id); storeGuestCart(next.filter((product) => !product.lineId)); return next })
  }, [user])

  const value = useMemo(() => ({ user, cart, authReady, login, register, logout, addProduct, updateQuantity, removeProduct, reloadServerCart, setUser }), [user, cart, authReady, login, register, logout, addProduct, updateQuantity, removeProduct, reloadServerCart])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

