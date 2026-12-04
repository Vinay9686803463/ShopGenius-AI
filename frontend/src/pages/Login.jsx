import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, Sparkles } from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export default function Login({ initialMode = 'login' }) {
  const { user, authReady, login, register } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mode, setMode] = useState(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const from = location.state?.from
  const destination = typeof from === 'string' && from.startsWith('/') ? from : '/'

  if (authReady && user) return <Navigate to={destination} replace />

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (mode === 'register' && password.length < 8) return setError('Use at least 8 characters for your password.')
    setBusy(true)
    try {
      const nextUser = mode === 'register'
        ? await register({ name: name.trim(), email: email.trim(), password })
        : await login({ email: email.trim(), password })
      window.dispatchEvent(new CustomEvent('shopgenius-authenticated', { detail: { user: nextUser } }))
      navigate(destination, { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-mark"><Sparkles size={19} /></div>
        <p className="eyebrow">WELCOME TO THE GOOD FINDS CLUB</p>
        <h2 id="auth-title">{mode === 'register' ? 'Create your account.' : 'Good to see you again.'}</h2>
        <p className="auth-subtitle">{mode === 'register' ? 'Save your favourites and make checkout a little easier.' : 'Sign in to see your bag, saved finds and orders.'}</p>
        <form onSubmit={submit} noValidate>
          {mode === 'register' && <label>Your name<input autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></label>}
          <label>Email address<input autoComplete="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>
          <label>Password<span className="password-field"><input autoComplete={mode === 'register' ? 'new-password' : 'current-password'} type={showPassword ? 'text' : 'password'} required minLength={mode === 'register' ? 8 : 1} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
          {error && <p role="alert" className="form-error">{error}</p>}
          <button className="checkout-btn auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}{!busy && <ArrowRight size={16} />}</button>
        </form>
        <p className="auth-switch">{mode === 'register' ? 'Already have an account?' : 'New around here?'} <button type="button" onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setError('') }}>{mode === 'register' ? 'Sign in' : 'Create an account'}</button></p>
        <small className="auth-safe">Passwords are securely hashed by the ShopGenius server.</small>
      </section>
    </div>
  )
}
