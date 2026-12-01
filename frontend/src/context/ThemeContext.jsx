import { useCallback, useEffect, useMemo, useState } from 'react'
import { ThemeContext } from './themeStore'
import { THEME_KEY, applyTheme, initialTheme, storedTheme } from './themeStorage'

export function ThemeProvider({ children, storageKey = THEME_KEY }) {
  const [theme, setTheme] = useState(() => {
    const next = initialTheme(storageKey)
    applyTheme(next)
    return next
  })

  useEffect(() => { applyTheme(theme) }, [theme])

  useEffect(() => {
    try { localStorage.setItem(storageKey, theme) } catch { /* Storage can be unavailable in private browsing. */ }
  }, [storageKey, theme])

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== storageKey) return
      if (event.newValue === 'light' || event.newValue === 'dark') setTheme(event.newValue)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey])

  useEffect(() => {
    if (storedTheme(storageKey)) return undefined
    if (!window.matchMedia) return undefined
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event) => {
      if (!storedTheme(storageKey)) setTheme(event.matches ? 'dark' : 'light')
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [storageKey])

  const toggleTheme = useCallback(() => {
    setTheme((current) => current === 'dark' ? 'light' : 'dark')
  }, [])

  const value = useMemo(() => ({ theme, isDark: theme === 'dark', setTheme, toggleTheme }), [theme, toggleTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
