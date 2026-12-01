export const THEME_KEY = 'shopgenius-theme'

export const THEME_COLORS = { light: '#f7f4ee', dark: '#0f1317' }

export function systemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function storedTheme(key = THEME_KEY) {
  try {
    const stored = localStorage.getItem(key)
    if (stored === 'light' || stored === 'dark') return stored
    for (const legacyKey of ['shopgenius-customer-theme', 'shopgenius-admin-theme']) {
      const legacy = localStorage.getItem(legacyKey)
      if (legacy === 'light' || legacy === 'dark') {
        localStorage.setItem(key, legacy)
        return legacy
      }
    }
  } catch { /* Ignore unavailable storage and fall back to the system theme. */ }
  return null
}

export function initialTheme(key = THEME_KEY) {
  return storedTheme(key) || systemTheme()
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', THEME_COLORS[theme])
}
