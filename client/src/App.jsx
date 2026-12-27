import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { Check } from 'lucide-react'
import api from './api'
import { AuthenticatedWorkspace } from './WorkspaceViews'
import ThemeColorDropdown, { normalizeThemeColor } from './ThemeColorDropdown'
import { dashboardForRole } from './roles'

const THEME_STORAGE_KEY = 'ae_theme'
const THEME_COLOR_STORAGE_KEY = 'accessease_theme_color'
const FONT_SCALE_STORAGE_KEY = 'ae_font_scale'
const VALID_THEMES = new Set(['light', 'dark', 'contrast'])

const resolveInitialTheme = () => {
  try {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY)
    if (VALID_THEMES.has(savedTheme)) return savedTheme
    const userRaw = localStorage.getItem('ae_user')
    if (userRaw) {
      const parsedUser = JSON.parse(userRaw)
      const stored = readStoredPreferences(parsedUser)
      if (stored && VALID_THEMES.has(stored.theme)) return stored.theme
    }
    const guestPrefs = readStoredPreferences(null)
    if (guestPrefs && VALID_THEMES.has(guestPrefs.theme)) return guestPrefs.theme
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark'
    }
  } catch {
    // Fall back to light theme when storage or matchMedia is unavailable
  }
  return 'light'
}

const resolveInitialFontScale = () => {
  try {
    const savedScale = Number(localStorage.getItem(FONT_SCALE_STORAGE_KEY))
    if (Number.isFinite(savedScale) && savedScale >= 100 && savedScale <= 200) return savedScale
    const userRaw = localStorage.getItem('ae_user')
    if (userRaw) {
      const parsedUser = JSON.parse(userRaw)
      const stored = readStoredPreferences(parsedUser)
      if (stored && Number.isFinite(stored.fontScale)) return stored.fontScale
    }
    const guestPrefs = readStoredPreferences(null)
    if (guestPrefs && Number.isFinite(guestPrefs.fontScale)) return guestPrefs.fontScale
  } catch {
    // Fall back to 100% when storage is unavailable
  }
  return 100
}

const defaultPrefs = {
  fontScale: 100, lineSpacing: 1.5, letterSpacing: 0, wordSpacing: 0, theme: 'light',
  underlineLinks: false, focusBorders: false, reduceMotion: false, keyboardPrompts: false, audioDescriptions: false,
  themeColor: 'navy', colorVision: 'none',
  speech: { rate: 1, pitch: 1, volume: 1, voice: '', readingAloud: false }
}
const minFontScale = 100
const maxFontScale = 200

const normalizePrefs = preferences => {
  const fontScale = Number(preferences?.fontScale)
  const theme = VALID_THEMES.has(preferences?.theme) ? preferences.theme : defaultPrefs.theme
  return {
    ...defaultPrefs,
    ...preferences,
    theme,
    themeColor: normalizeThemeColor(preferences?.themeColor),
    colorVision: ['none', 'protanopia', 'deuteranopia', 'tritanopia'].includes(preferences?.colorVision) ? preferences.colorVision : 'none',
    speech: { ...defaultPrefs.speech, ...(preferences?.speech || {}) },
    fontScale: Number.isFinite(fontScale)
      ? Math.min(maxFontScale, Math.max(minFontScale, fontScale))
      : defaultPrefs.fontScale
  }
}

const preferenceStorageKey = account => `ae_accessibility_prefs:${account?.id || account?._id || account?.email || 'guest'}`
const preferenceDirtyKey = account => `${preferenceStorageKey(account)}:unsynced`

const readLegacySpeech = account => {
  try {
    return JSON.parse(localStorage.getItem(`ae_accessibility_speech_prefs:${account?.id || account?._id || account?.email || 'guest'}`) || 'null')
  } catch (error) {
    console.warn('Could not read saved speech preferences', error)
    return null
  }
}

const readStoredPreferences = account => {
  const key = preferenceStorageKey(account)
  const stored = localStorage.getItem(key)
  if (!stored) return null
  try {
    const parsed = JSON.parse(stored)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid preferences')
    return parsed
  } catch {
    localStorage.removeItem(key)
    return null
  }
}

function App() {
  const [user, setUser] = useState(null)
  const [sessionStatus, setSessionStatus] = useState(() => localStorage.getItem('ae_token') ? 'checking' : 'ready')
  const [sessionAttempt, setSessionAttempt] = useState(0)
  const [sessionError, setSessionError] = useState('')
  const [prefs, setPrefs] = useState(() => {
    const initialTheme = resolveInitialTheme()
    const initialFontScale = resolveInitialFontScale()
    const currentUser = (() => {
      try {
        return JSON.parse(localStorage.getItem('ae_user') || 'null')
      } catch {
        return null
      }
    })()
    const cached = readStoredPreferences(currentUser)
    return normalizePrefs({
      speech: readLegacySpeech(currentUser),
      themeColor: localStorage.getItem(THEME_COLOR_STORAGE_KEY),
      ...cached, theme: initialTheme, fontScale: initialFontScale
    })
  })
  const themeColor = prefs.themeColor
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs
  const [syncStatus, setSyncStatus] = useState('idle')
  const syncQueueRef = useRef(Promise.resolve())
  const prefsRevisionRef = useRef(0)
  const [toast, setToast] = useState('')
  const toastTimerRef = useRef(null)
  const prefsSaveTimerRef = useRef(null)
  const navigate = useNavigate()

  useLayoutEffect(() => {
    document.documentElement.dataset.themeColor = themeColor
    try {
      localStorage.setItem(THEME_COLOR_STORAGE_KEY, themeColor)
    } catch (error) {
      console.warn('Theme color could not be saved', error)
    }
  }, [themeColor])

  useEffect(() => {
    const handleStorage = event => {
      if (event.key === THEME_COLOR_STORAGE_KEY || event.key === null) {
        setPrefs(current => normalizePrefs({ ...current, themeColor: event.newValue }))
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  useEffect(() => {
    const handleAuthStorage = event => {
      if (event.key !== 'ae_token' && event.key !== null) return
      setUser(null)
      setSessionError('')
      setSessionStatus(localStorage.getItem('ae_token') ? 'checking' : 'ready')
      setSessionAttempt(attempt => attempt + 1)
    }
    window.addEventListener('storage', handleAuthStorage)
    return () => window.removeEventListener('storage', handleAuthStorage)
  }, [])

  useEffect(() => {
    const handlePreferenceStorage = event => {
      if (event.key === THEME_STORAGE_KEY && VALID_THEMES.has(event.newValue)) {
        setPrefs(current => normalizePrefs({ ...current, theme: event.newValue }))
      } else if (event.key === FONT_SCALE_STORAGE_KEY && event.newValue !== null) {
        const fontScale = Number(event.newValue)
        if (Number.isFinite(fontScale) && fontScale >= minFontScale && fontScale <= maxFontScale) {
          setPrefs(current => normalizePrefs({ ...current, fontScale }))
        }
      } else if (event.key === preferenceStorageKey(user) && event.newValue) {
        try {
          const stored = JSON.parse(event.newValue)
          setPrefs(current => normalizePrefs({ ...current, ...stored }))
        } catch (error) {
          console.warn('Could not synchronize accessibility preferences', error)
        }
      }
    }
    window.addEventListener('storage', handlePreferenceStorage)
    return () => window.removeEventListener('storage', handlePreferenceStorage)
  }, [user])

  useEffect(() => {
    if (sessionStatus !== 'checking') return
    let active = true
    const token = localStorage.getItem('ae_token')
    if (!token) {
      setSessionStatus('ready')
      return
    }
    api.get('/auth/me').then(({ data }) => {
      if (!active || localStorage.getItem('ae_token') !== token) return
      if (!dashboardForRole(data.user?.role)) throw new Error('Your account has an unsupported role.')
      localStorage.setItem('ae_user', JSON.stringify(data.user))
      setUser(data.user)
      setSessionStatus('ready')
    }).catch(error => {
      if (!active || localStorage.getItem('ae_token') !== token) return
      if (error.response?.status === 401) {
        localStorage.removeItem('ae_token')
        localStorage.removeItem('ae_user')
        setUser(null)
        setSessionStatus('ready')
        notify('Your session has expired. Please sign in again.')
      } else {
        setSessionError(error.response?.data?.error || error.message || 'Could not verify your session. Please try again.')
        setSessionStatus('error')
      }
    })
    return () => { active = false }
  }, [sessionStatus, sessionAttempt])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = prefs.theme
    document.documentElement.dataset.underlineLinks = String(Boolean(prefs.underlineLinks))
    document.documentElement.dataset.focusBorders = String(Boolean(prefs.focusBorders))
    document.documentElement.dataset.reduceMotion = String(Boolean(prefs.reduceMotion))
    document.documentElement.dataset.colorVision = prefs.colorVision
    try {
      localStorage.setItem(THEME_STORAGE_KEY, prefs.theme)
      localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(prefs.fontScale))
    } catch {}
    document.documentElement.style.setProperty('--font-scale', `${prefs.fontScale}%`)
    document.documentElement.style.setProperty('--line-spacing', prefs.lineSpacing)
    document.documentElement.style.setProperty('--letter-spacing', Number.isFinite(prefs.letterSpacingEm) ? `${prefs.letterSpacingEm}em` : `${prefs.letterSpacing}px`)
    document.documentElement.style.setProperty('--word-spacing', `${prefs.wordSpacing}px`)
  }, [prefs])

  useEffect(() => {
    if (!user) return
    const cachedPrefs = readStoredPreferences(user)
    let active = true
    const prefsAtRequest = prefsRef.current
    api.get('/preferences').then(r => {
      if (!active || prefsRef.current !== prefsAtRequest) return
      const dirty = localStorage.getItem(preferenceDirtyKey(user)) === 'true'
      const nextPrefs = normalizePrefs({
        speech: readLegacySpeech(user),
        themeColor: localStorage.getItem(THEME_COLOR_STORAGE_KEY),
        ...cachedPrefs,
        ...r.data,
        ...(dirty ? cachedPrefs : {})
      })
      prefsRef.current = nextPrefs
      setPrefs(nextPrefs)
      localStorage.setItem(preferenceStorageKey(user), JSON.stringify(nextPrefs))
      localStorage.setItem(THEME_STORAGE_KEY, nextPrefs.theme)
      localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(nextPrefs.fontScale))
      if (dirty || !r.data.speech || !r.data.themeColor || !r.data.colorVision) updatePrefs(nextPrefs)
      else setSyncStatus('synced')
    }).catch(error => {
      console.warn('Could not load synced preferences', error)
      setSyncStatus('local')
      notify('Profile sync unavailable; using preferences saved on this device')
    })
    return () => { active = false }
  }, [user])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
      if (prefsSaveTimerRef.current) window.clearTimeout(prefsSaveTimerRef.current)
    }
  }, [])

  const notify = message => {
    setToast(message)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(''), 3000)
  }
  const updateThemeColor = nextColor => {
    return updatePrefs({ themeColor: normalizeThemeColor(nextColor) })
  }
  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    const dashboard = dashboardForRole(data.user?.role)
    if (!dashboard) throw new Error('Your account has an unsupported role.')
    localStorage.setItem('ae_token', data.token); localStorage.setItem('ae_user', JSON.stringify(data.user))
    const cachedPrefs = readStoredPreferences(data.user)
    const dirty = localStorage.getItem(preferenceDirtyKey(data.user)) === 'true'
    const nextPrefs = normalizePrefs({ speech: readLegacySpeech(data.user), themeColor: localStorage.getItem(THEME_COLOR_STORAGE_KEY), ...cachedPrefs, ...data.preferences, ...(dirty ? cachedPrefs : {}) })
    localStorage.setItem(preferenceStorageKey(data.user), JSON.stringify(nextPrefs))
    localStorage.setItem(THEME_STORAGE_KEY, nextPrefs.theme)
    localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(nextPrefs.fontScale))
    setUser(data.user); setPrefs(nextPrefs); navigate(dashboard, { replace: true })
    notify(`Welcome back, ${data.user.name}`)
  }
  const register = async form => {
    const { data } = await api.post('/auth/register', { fullName: form.name, email: form.email, password: form.password })
    if (data.user?.role !== 'student') throw new Error('Your account could not be registered as a student.')
    localStorage.setItem('ae_token', data.token); localStorage.setItem('ae_user', JSON.stringify(data.user))
    const nextPrefs = normalizePrefs({ speech: readLegacySpeech(data.user), themeColor: localStorage.getItem(THEME_COLOR_STORAGE_KEY), ...readStoredPreferences(data.user), ...data.preferences })
    localStorage.setItem(preferenceStorageKey(data.user), JSON.stringify(nextPrefs))
    localStorage.setItem(THEME_STORAGE_KEY, nextPrefs.theme)
    localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(nextPrefs.fontScale))
    setUser(data.user); setPrefs(nextPrefs); navigate(dashboardForRole(data.user.role), { replace: true })
    notify('Your account is ready')
  }
  const logout = () => {
    if (prefsSaveTimerRef.current) window.clearTimeout(prefsSaveTimerRef.current)
    const activeTheme = resolveInitialTheme()
    const activeFontScale = resolveInitialFontScale()
    localStorage.removeItem('ae_token'); localStorage.removeItem('ae_user')
    prefsRevisionRef.current += 1
    setSyncStatus('idle')
    setUser(null); setSessionStatus('ready'); setSessionError(''); setPrefs({ ...defaultPrefs, theme: activeTheme, themeColor, fontScale: activeFontScale }); navigate('/login'); notify('You have signed out')
  }
  const updatePrefs = next => {
    const changes = typeof next === 'function' ? next(prefsRef.current) : next
    const merged = normalizePrefs({ ...prefsRef.current, ...changes })
    prefsRef.current = merged
    setPrefs(merged)
    let cachedLocally = false
    try {
      localStorage.setItem(THEME_STORAGE_KEY, merged.theme)
      localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(merged.fontScale))
      localStorage.setItem(THEME_COLOR_STORAGE_KEY, merged.themeColor)
      localStorage.setItem(preferenceStorageKey(user), JSON.stringify(merged))
      if (user) localStorage.setItem(preferenceDirtyKey(user), 'true')
      cachedLocally = true
    } catch {
      notify('Preferences could not be saved on this device')
    }
    if (user) {
      const revision = ++prefsRevisionRef.current
      const token = localStorage.getItem('ae_token')
      setSyncStatus('saving')
      if (prefsSaveTimerRef.current) window.clearTimeout(prefsSaveTimerRef.current)
      prefsSaveTimerRef.current = window.setTimeout(() => {
        syncQueueRef.current = syncQueueRef.current.then(async () => {
          if (localStorage.getItem('ae_token') !== token) return
          await api.put('/preferences', merged)
          if (revision !== prefsRevisionRef.current || localStorage.getItem('ae_token') !== token) return
          localStorage.removeItem(preferenceDirtyKey(user))
          setSyncStatus('synced')
        }).catch(error => {
          console.warn('Could not sync preferences', error)
          if (revision !== prefsRevisionRef.current) return
          setSyncStatus(cachedLocally ? 'local' : 'error')
          notify(cachedLocally ? 'Profile sync failed; preferences are saved on this device' : 'Preferences could not be saved')
        })
      }, 220)
    } else {
      setSyncStatus(cachedLocally ? 'local' : 'error')
    }
    return cachedLocally
  }

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to main content</a>
    {sessionStatus !== 'ready' ? <main id="main-content" className="auth-form-wrap">
      {sessionStatus === 'checking' ? <p role="status">Checking your session…</p> : <div className="auth-form-card">
        <p role="alert">Could not verify your session: {sessionError}</p>
        <button type="button" className="auth-submit-btn" onClick={() => { setSessionError(''); setSessionStatus('checking') }}>Try again</button>
        <button type="button" onClick={logout}>Sign in instead</button>
      </div>}
    </main> : user ? <AuthenticatedWorkspace user={user} prefs={prefs} updatePrefs={updatePrefs} logout={logout} notify={notify} themeColor={themeColor} updateThemeColor={updateThemeColor} syncStatus={syncStatus}/> : <Routes><Route path="/login" element={<Auth onLogin={login} onRegister={register} prefs={prefs} updatePrefs={updatePrefs} themeColor={themeColor} updateThemeColor={updateThemeColor}/>}/><Route path="/register" element={<Auth onLogin={login} onRegister={register} prefs={prefs} updatePrefs={updatePrefs} themeColor={themeColor} updateThemeColor={updateThemeColor}/>}/><Route path="*" element={<Navigate to="/login" replace/>}/></Routes>}
    {toast && <div className="toast" role="status"><Check size={17}/>{toast}</div>}
  </div>
}

const DISPLAY_MODES = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'contrast', label: 'High contrast' }
]

const AUTH_FEATURES = [
  'Text-to-speech on every lesson',
  'Adjustable text size and spacing',
  'Light, Dark and High contrast modes',
  'Full keyboard navigation'
]

function Auth({ onLogin, onRegister, prefs, updatePrefs, themeColor, updateThemeColor }) {
  const navigate = useNavigate()
  const mode = useLocation().pathname === '/register' ? 'register' : 'login'
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [forgotNotice, setForgotNotice] = useState(false)
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const submit = async e => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      mode === 'login' ? await onLogin(form.email, form.password) : await onRegister(form)
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`auth-layout ${mode === 'login' ? 'login-layout' : 'register-layout'}`}>
      <section className="auth-visual" aria-label="About AccessEase">
        <div className="auth-brand">
          {mode === 'login' ? (
            <>
              <svg className="auth-brand-icon" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <circle cx="32" cy="12" r="4" fill="currentColor" />
                <path d="M22 20l10 3 10-3M32 23v9m0 0-7 7m7-7 7 7M12 19l4 4 7-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M32 43c-4-5-8-9-13-9-6 0-11 4-11 10s5 9 11 9c5 0 9-5 13-10Zm0 0c4-5 8-9 13-9 6 0 11 4 11 10s-5 9-11 9c-5 0-9-5-13-10Z" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="auth-brand-text">
                <span className="auth-brand-name">AccessEase</span>
                <span className="auth-brand-subtitle">Accessible LMS</span>
              </span>
            </>
          ) : 'AccessEase'}
        </div>

        <div className="auth-copy">
          <span className="auth-eyebrow">A more inclusive way to learn</span>
          <h2>Learning that adapts to you.</h2>
          <p>
            An accessible e-learning platform that adjusts to your needs, your pace and your way of learning.
          </p>
          <ul className="auth-points">
            {AUTH_FEATURES.map(feature => (
              <li key={feature} className="auth-feature">
                <Check size={18} aria-hidden="true" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="auth-visual-footer">© 2026 AccessEase</div>
      </section>

      <section className="auth-form-side" id="main-content">
        <div className="auth-top-bar">
          <div className="mobile-brand">AccessEase</div>
          <div className="display-mode-toggle" role="group" aria-label="Display mode">
            {DISPLAY_MODES.map(option => (
              <button
                key={option.id}
                type="button"
                className={`display-mode-btn ${prefs.theme === option.id ? 'active' : ''}`}
                aria-pressed={prefs.theme === option.id}
                onClick={() => updatePrefs({ theme: option.id })}
              >
                {option.label}
              </button>
            ))}
          </div>
          {mode === 'login' && <ThemeColorDropdown value={themeColor} onChange={updateThemeColor} displayMode={prefs.theme} />}
        </div>

        <div className="auth-form-wrap">
          <div className="auth-form-card">
            <h1>{mode === 'login' ? 'Sign in' : 'Create a new account'}</h1>
            <p className="auth-subtitle">
              {mode === 'login' ? 'Continue your learning journey.' : 'A few details and you are ready to begin.'}
            </p>

            <form onSubmit={submit} className="auth-form">
              {mode === 'register' && (
                <div className="auth-field">
                  <label htmlFor="auth-name">Full name</label>
                  <input
                    id="auth-name"
                    required
                    minLength="2"
                    autoComplete="name"
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    placeholder="Your name"
                  />
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="auth-email">Email address</label>
                <input
                  id="auth-email"
                  required
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  placeholder="Enter your email"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="auth-password">Password</label>
                <div className="auth-password-field">
                  <input
                    id="auth-password"
                    required
                    minLength="8"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={e => setForm({ ...form, password: e.target.value })}
                    placeholder="Enter your password"
                  />
                  <button
                    className="password-visibility"
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {mode === 'login' && (
                <div className="auth-forgot-row">
                  <a
                    href="#forgot-password"
                    className="auth-forgot-link"
                    onClick={e => {
                      e.preventDefault()
                      setForgotNotice(v => !v)
                    }}
                  >
                    Forgot password?
                  </a>
                </div>
              )}

              {mode === 'login' && forgotNotice && (
                <div className="auth-info-note" role="status">
                  Contact your AccessEase administrator if you need to reset your password.
                </div>
              )}

              {error && <div className="form-error" role="alert">{error}</div>}

              <button type="submit" className="auth-submit-btn" disabled={busy}>
                {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            <div className="auth-divider" aria-hidden="true"><span>or</span></div>

            <button
              type="button"
              className="auth-secondary-btn"
              onClick={() => {
                setError('')
                setForgotNotice(false)
                navigate(mode === 'login' ? '/register' : '/login')
              }}
            >
              {mode === 'login' ? 'Create a new account' : 'Sign in'}
            </button>

            <p className="auth-note">A safe and accessible learning space for all learners.</p>
          </div>
        </div>
      </section>
    </div>
  )
}

export default App
