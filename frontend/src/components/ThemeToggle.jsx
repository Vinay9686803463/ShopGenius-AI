import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/useTheme'

export default function ThemeToggle({ className = '' }) {
  const { theme, toggleTheme } = useTheme()
  const dark = theme === 'dark'
  const label = dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'
  return (
    <button
      type="button"
      className={`theme-toggle ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={dark}
      title={label}
    >
      {dark ? <Sun className="theme-toggle-icon" size={18} strokeWidth={1.8} /> : <Moon className="theme-toggle-icon" size={18} strokeWidth={1.8} />}
    </button>
  )
}
