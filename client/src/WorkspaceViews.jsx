import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Routes, Route, Navigate, useNavigate, useLocation, Link, useParams, useSearchParams, matchPath } from 'react-router-dom'
import {
  Accessibility, Activity, AudioLines, BookOpen, BookMarked, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp,
  CircleHelp, GraduationCap, LayoutDashboard, LogOut, Menu, TrendingUp, TrendingDown,
  Play, Pause, Square, RotateCcw, SkipBack, SkipForward,
  Plus, Search, Settings, ShieldCheck, Users, Volume2, X, Type,
  ArrowRight, ArrowLeft, Clock3, Sparkles, PanelLeftClose, PanelLeftOpen,
  Bell, BarChart3, ExternalLink, Video, FileCheck2, Edit3, Trash2, MoreHorizontal,
  CheckCircle2, Layers, Upload, CalendarDays, ClipboardCheck, Download, BookOpenCheck
} from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import api from './api'
import ThemeColorDropdown from './ThemeColorDropdown'
import AccessibilityPage from './AccessibilityPage'
import MyCoursesView from './MyCoursesView'
import ProgressView from './ProgressView'
import CalendarPage, {
  buildMonthGrid,
  formatShortDate,
  formatTime12h,
  getEventDateKey,
  getEventTimePart,
  getEventTypeMeta,
  parseDateKey,
  toDateKey,
  toNowIsoLocal
} from './CalendarPage'
import QuizzesPage from './QuizzesPage'
import { QuizAdminBuilder, AdminGradeAttemptPage } from './QuizAdminBuilder'
import { QuizTakePage, QuizResultsPage } from './QuizAttemptPage'
import './workspace.css'
import './admin-analytics.css'
import { Badge, Button, Card, PageHeader, StatsStrip, TableList } from './UIComponents'
import AdminReports from './AdminReports'
import CertificatesPage from './CertificatesPage'
import StudentCertificates from './StudentCertificates'
import { dashboardForRole } from './roles'
import { getYoutubeVideoId, getYoutubeEmbedUrl } from './youtube'

const minFontScale = 100
const maxFontScale = 200
const TEXT_SIZE_STEPS = [100, 125, 150, 200]
const DISPLAY_MODE_OPTIONS = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'contrast', label: 'High contrast' }
]

const initialsForName = name => {
  const initials = String(name || '').trim().split(/\s+/).filter(Boolean)
    .slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase()
  return initials || 'S'
}

const SIDEBAR_LINKS = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['student', 'admin'], group: 'Learning' },
  { label: 'Course Library', path: '/courses', icon: BookOpen, roles: ['student', 'admin'], group: 'Learning' },
  { label: 'My Courses', path: '/my-courses', icon: BookMarked, roles: ['student'], group: 'Learning' },
  { label: 'Quizzes', path: '/quizzes', icon: ClipboardCheck, roles: ['student', 'admin'], group: 'Learning' },
  { label: 'Calendar', path: '/calendar', icon: CalendarDays, roles: ['student', 'admin'], group: 'Learning' },
  { label: 'My Progress', path: '/progress', icon: BarChart3, roles: ['student'], group: 'Learning' },
  { label: 'Accessibility', path: '/accessibility', icon: Accessibility, roles: ['student', 'admin'], group: 'Learning' },
  { label: 'My Profile', path: '/student/profile', icon: Users, roles: ['student'], group: 'Learning' },
  { label: 'Certificates', path: '/student/certificates', icon: FileCheck2, roles: ['student'], group: 'Learning' },
  { label: 'Support & Help', path: '/student/support', icon: CircleHelp, roles: ['student'], group: 'Learning' },
  { label: 'Admin Console', path: '/admin', icon: Settings, roles: ['admin'], group: 'Administration' },
  { label: 'Students', path: '/students', icon: Users, roles: ['admin'], group: 'Administration' },
  { label: 'Certificates', path: '/admin/certificates', icon: FileCheck2, roles: ['admin'], group: 'Administration' },
  { label: 'Reports', path: '/admin/reports', icon: FileCheck2, roles: ['admin'], group: 'Administration' }
]

function AdminRoute({ user, children }) {
  return user.role === 'admin'
    ? children
    : <Navigate to="/student/dashboard" replace state={{ accessDenied: true }} />
}

function StudentRoute({ user, children }) {
  return user.role === 'student' ? children : <Navigate to="/dashboard" replace state={{ accessDenied: true }} />
}

export function formatLearningTime(totalMinutes) {
  const mins = Number(totalMinutes) || 0
  if (mins <= 0) return '0 min'
  const hrs = Math.floor(mins / 60)
  const rem = mins % 60
  if (hrs === 0) return `${rem} min`
  if (rem === 0) return `${hrs} hr`
  return `${hrs} hr ${rem} min`
}

export function formatRelativeTime(dateStr) {
  if (!dateStr) return 'Recently'
  const date = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T') + 'Z')
  if (Number.isNaN(date.getTime())) return 'Recently'
  const diffMs = Date.now() - date.getTime()
  const diffMins = Math.max(1, Math.floor(diffMs / 60000))
  if (diffMins < 60) return `${diffMins} min ago`
  const diffHours = Math.floor(diffMins / 60)
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays === 1) return '1 day ago'
  if (diffDays < 7) return `${diffDays} days ago`
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function formatActivityDate(dateStr) {
  const date = new Date(dateStr.includes('T') ? dateStr : `${dateStr.replace(' ', 'T')}Z`)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export function CourseIllustration() {
  return (
    <div className="course-art" aria-hidden="true">
      <BookOpen size={24} strokeWidth={1.6} />
    </div>
  )
}

export function AuthenticatedWorkspace({ user, prefs, updatePrefs, logout, notify, themeColor, updateThemeColor, syncStatus }) {
  const speechPrefs = prefs.speech
  const previousThemeRef = useRef(prefs.theme === 'contrast' ? 'light' : prefs.theme)
  useEffect(() => {
    if (prefs.theme !== 'contrast') previousThemeRef.current = prefs.theme
  }, [prefs.theme])
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
  const updateSpeechPrefs = changes => updatePrefs(current => ({ speech: { ...current.speech, ...changes } }))
  const [sidebar, setSidebar] = useState(true)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [topSearch, setTopSearch] = useState('')
  const [dashboardSearch, setDashboardSearch] = useState(null)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [recentActivities, setRecentActivities] = useState([])
  const [notifications, setNotifications] = useState([])
  const [unreadNotifCount, setUnreadNotifCount] = useState(0)
  const [notifSeen, setNotifSeen] = useState(false)
  const [weeklyTaskCount, setWeeklyTaskCount] = useState(null)

  const navigate = useNavigate()
  const location = useLocation()
  const notifRef = useRef(null)
  const profileRef = useRef(null)
  const topSearchInputRef = useRef(null)
  const searchRequestRef = useRef(0)
  const sidebarRole = user.role === 'admin' ? 'admin' : user.role === 'student' ? 'student' : null
  const isAdminDashboard = sidebarRole === 'admin' && ['/', '/dashboard'].includes(location.pathname)
  const hasAdminSearch = sidebarRole === 'admin' && location.pathname !== '/courses'
  const dashboardPath = dashboardForRole(user.role)
  const sidebarLinks = SIDEBAR_LINKS.filter(item => item.roles.includes(sidebarRole))
    .map(item => {
      if (item.path === '/dashboard') return { ...item, path: dashboardPath, label: sidebarRole === 'student' ? 'My Dashboard' : item.label }
      if (sidebarRole === 'student' && item.path === '/calendar') return { ...item, label: 'Calendar & Schedule' }
      if (sidebarRole === 'student' && item.path === '/accessibility') return { ...item, label: 'Accessibility Tools' }
      return item
    })
  const sidebarGroups = [...new Set(sidebarLinks.map(item => item.group))]

  useEffect(() => {
    if (!location.state?.accessDenied) return
    notify("You don't have access to this page.")
    navigate(`${location.pathname}${location.search}${location.hash}`, { replace: true, state: null })
  }, [location.key])

  useEffect(() => {
    setMobileNavOpen(false)
    searchRequestRef.current++
    setDashboardSearch(null)
    if (location.pathname === '/courses') {
      const q = new URLSearchParams(location.search).get('q') || ''
      setTopSearch(q)
    }
    if (!location.search && !location.hash) {
      window.scrollTo({ top: 0, behavior: 'auto' })
    }
    api.get('/dashboard').then(r => {
      if (r.data?.activities) setRecentActivities(r.data.activities.slice(0, 5))
    }).catch(() => {})
    api.get('/notifications').then(r => {
      if (r.data) {
        setNotifications(Array.isArray(r.data.notifications) ? r.data.notifications.slice(0, 10) : [])
        setUnreadNotifCount(Number(r.data.unreadCount || 0))
      }
    }).catch(() => {})
  }, [location.pathname, location.search, location.hash])

  const markNotifRead = async notifId => {
    setNotifications(prev => prev.map(n => (n.id === notifId ? { ...n, isRead: true } : n)))
    setUnreadNotifCount(c => Math.max(0, c - 1))
    try {
      await api.put(`/notifications/${notifId}/read`)
    } catch {}
  }

  const markAllNotifsRead = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })))
    setUnreadNotifCount(0)
    setNotifSeen(true)
    try {
      await api.put('/notifications/read-all')
    } catch {}
  }

  useEffect(() => {
    const recordedFeatures = new Set()
    const recordUse = feature => {
      if (recordedFeatures.has(feature) || user.role !== 'student') return
      recordedFeatures.add(feature)
      api.post('/accessibility/usage', { feature }).catch(error => {
        console.warn(`Could not record ${feature} accessibility usage`, error)
      })
    }
    const onPointerDown = e => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileMenuOpen(false)
    }
    const onKeyDown = e => {
      const activeElement = document.activeElement
      const isControl = activeElement?.matches?.('a,button,[role="button"],input,select,textarea')
      if (e.key === 'Tab' || (isControl && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(e.key))) {
        recordUse('keyboard')
      }
      if (e.key === 'Escape') {
        setNotifOpen(false)
        setProfileMenuOpen(false)
        setMobileNavOpen(false)
        searchRequestRef.current++
        setDashboardSearch(null)
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        topSearchInputRef.current?.focus()
        topSearchInputRef.current?.select()
      }
      if (e.altKey && (e.key === '/' || e.code === 'Slash')) {
        e.preventDefault()
        setNotifOpen(false)
        setProfileMenuOpen(false)
        navigate('/accessibility')
      }
    }
    const onSpeechControl = event => {
      const control = event.target?.closest?.('button[aria-label], [role="button"][aria-label]')
      if (/read .* aloud|read aloud|text.to.speech/i.test(control?.getAttribute('aria-label') || '')) {
        recordUse('text_to_speech')
      }
    }
    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('click', onSpeechControl)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('click', onSpeechControl)
    }
  }, [navigate, user.role])

  const breadcrumbTrail = useMemo(() => {
    const p = location.pathname
    if (p === '/' || p === '/dashboard' || p === '/student/dashboard') return { parent: null, current: 'Dashboard' }
    if (p === '/courses') return { parent: null, current: 'Course Library' }
    if (p === '/my-courses') return { parent: null, current: 'My Courses' }
    if (p === '/quizzes') return { parent: null, current: 'Quizzes & Assessments' }
    if (p.startsWith('/quizzes/') && p.endsWith('/manage')) {
      return { parent: { to: '/quizzes', label: 'Quizzes & Assessments' }, current: 'Quiz Editor' }
    }
    if (p.startsWith('/quizzes/') && p.endsWith('/take')) {
      return { parent: { to: '/quizzes', label: 'Quizzes & Assessments' }, current: 'Quiz Attempt' }
    }
    if (p.startsWith('/quiz-attempts/') && p.endsWith('/results')) {
      return { parent: { to: '/quizzes', label: 'Quizzes & Assessments' }, current: 'Quiz Results' }
    }
    if (p.startsWith('/quiz-attempts/') && p.endsWith('/grade')) {
      return { parent: { to: '/quizzes', label: 'Quizzes & Assessments' }, current: 'Grade Attempt' }
    }
    if (p === '/calendar') return { parent: null, current: 'Calendar' }
    if (p === '/progress') return { parent: null, current: 'My Progress' }
    if (p === '/accessibility') return { parent: null, current: 'Accessibility' }
    if (p === '/student/profile') return { parent: null, current: 'My Profile' }
    if (p === '/student/certificates') return { parent: null, current: 'My Certificates' }
    if (p === '/student/support') return { parent: null, current: 'Support & Help' }
    if (p === '/admin') return { parent: null, current: 'Admin Console' }
    if (p === '/admin/certificates') return { parent: { to: '/dashboard', label: 'Dashboard' }, current: 'Certificate Eligibility & Issuance' }
    if (p === '/admin/students' || p === '/students') return { parent: { to: '/admin', label: 'Admin Console' }, current: 'Student Accounts' }
    if (p === '/admin/reports') return { parent: { to: '/dashboard', label: 'Dashboard' }, current: 'Reports' }
    if (p.startsWith('/course/')) return { parent: { to: '/courses', label: 'Course Library' }, current: 'Course Details' }
    if (p.startsWith('/lesson/')) return { parent: { to: '/courses', label: 'Course Library' }, current: 'Lesson Reader' }
    return { parent: null, current: 'Dashboard' }
  }, [location.pathname, location.search, location.hash])

  useEffect(() => {
    document.title = `${breadcrumbTrail.current} · AccessEase`
    return () => {
      document.title = 'AccessEase | Inclusive Learning'
    }
  }, [breadcrumbTrail.current])

  const handleSidebarToggle = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
      setMobileNavOpen(open => !open)
    } else {
      setSidebar(open => !open)
    }
  }

  const handleTopSearch = async e => {
    e.preventDefault()
    const q = topSearch.trim()
    if (hasAdminSearch && q) {
      const requestId = ++searchRequestRef.current
      setDashboardSearch({ query: q, loading: true, results: [] })
      try {
        const [coursesResponse, studentsResponse] = await Promise.all([
          api.get('/admin/courses'), api.get('/admin/students')
        ])
        if (!Array.isArray(coursesResponse.data) || !Array.isArray(studentsResponse.data)) throw new Error('Unexpected search response')
        const match = value => String(value || '').toLowerCase().includes(q.toLowerCase())
        const reports = [
          ['Student progress', 'student-progress'],
          ['Course performance', 'course-performance'],
          ['Accessibility usage', 'accessibility-usage'],
          ['Activity log', 'activity-log']
        ]
        if (requestId !== searchRequestRef.current) return
        setDashboardSearch({
          query: q,
          loading: false,
          results: [
            ...coursesResponse.data.filter(course => match(course.title)).slice(0, 5).map(course => ({ label: course.title, kind: 'Course', to: `/course/${course.id}` })),
            ...studentsResponse.data.filter(student => match(student.name) || match(student.email)).slice(0, 5).map(student => ({ label: `${student.name} (${student.email})`, kind: 'Student', to: `/students?q=${encodeURIComponent(student.email)}` })),
            ...reports.filter(([label]) => match(label) || match('report')).map(([label, type]) => ({ label, kind: 'Report', to: `/admin/reports?type=${type}` }))
          ]
        })
      } catch {
        if (requestId === searchRequestRef.current) setDashboardSearch({ query: q, loading: false, results: [], error: 'Search could not be completed. Please try again.' })
      }
      return
    }
    setDashboardSearch(null)
    navigate(q ? `/courses?q=${encodeURIComponent(q)}` : '/courses')
  }

  const displayName = user.name
  const displayRole = user.role === 'admin' ? 'Administrator' : user.role === 'student' ? 'Student' : user.role
  const currentFontScale = Math.min(maxFontScale, Math.max(minFontScale, Number(prefs.fontScale) || 100))
  const decreaseFont = () => {
    const nextScale = [...TEXT_SIZE_STEPS].reverse().find(step => step < currentFontScale) ?? TEXT_SIZE_STEPS[0]
    updatePrefs({ fontScale: nextScale })
  }
  const increaseFont = () => {
    const nextScale = TEXT_SIZE_STEPS.find(step => step > currentFontScale) ?? TEXT_SIZE_STEPS[TEXT_SIZE_STEPS.length - 1]
    updatePrefs({ fontScale: nextScale })
  }

  return (
    <div className={`workspace ae-workspace ${location.pathname === '/accessibility' ? 'ae-accessibility-workspace' : ''} ${sidebarRole === 'admin' ? 'ae-role-admin' : 'ae-role-student'} ${isAdminDashboard ? 'ae-classic-admin' : ''} ${currentFontScale > 100 ? 'ae-large-text' : ''} ${sidebar ? '' : 'sidebar-collapsed'} ${mobileNavOpen ? 'ae-mobile-nav-open' : ''}`}>
      {mobileNavOpen && (
        <div
          className="ae-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <aside className="sidebar ae-sidebar" aria-label="Workspace sidebar">
        <div className="ae-sidebar-head">
          <Link to={dashboardPath} className="brand ae-brand">
            <span className="ae-brand-mark" aria-hidden="true"><Accessibility size={16} /></span>
            <div>
              <b>AccessEase</b>
              <small>Accessible LMS</small>
            </div>
          </Link>
          <button
            type="button"
            className="icon-button ae-mobile-close-btn"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="side-nav ae-side-nav" aria-label="Main">
          {sidebarGroups.map(group => (
            <React.Fragment key={group}>
              <div className="ae-sidebar-group-heading">{group}</div>
              {sidebarLinks.filter(item => item.group === group).map(item => {
                const aliasActive = (item.path === dashboardPath && location.pathname === '/') ||
                  (item.path === '/students' && location.pathname === '/admin/students') ||
                  (item.path === '/courses' && /^\/(course|lesson)\//.test(location.pathname)) ||
                  (item.path === '/quizzes' && location.pathname.startsWith('/quiz-attempts/'))
                const isActive = aliasActive || Boolean(matchPath({
                  path: item.path,
                  end: item.path === dashboardPath || item.path === '/admin'
                }, location.pathname))
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={isActive ? 'active' : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    title={!sidebar ? item.label : undefined}
                  >
                    <item.icon className="ae-nav-icon" size={18} aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </React.Fragment>
          ))}
        </nav>

        <div className="sidebar-bottom ae-sidebar-bottom" role="group" aria-label="Account">
          {sidebarRole === 'student' && <section className="student-quick-a11y" aria-labelledby="student-quick-title">
            <div className="student-quick-heading"><strong id="student-quick-title">Quick Accessibility</strong><span>{speechPrefs.readingAloud || prefs.theme === 'contrast' ? 'Active' : 'Off'}</span></div>
            <button type="button" className="student-quick-switch" role="switch" aria-checked={Boolean(speechPrefs.readingAloud)} disabled={!speechSupported}
              onClick={() => updateSpeechPrefs({ readingAloud: !speechPrefs.readingAloud })}>
              <span>Text-to-Speech</span><span className="ae-control-switch" aria-hidden="true"><span /></span>
            </button>
            {!speechSupported && <small>Speech is unavailable in this browser.</small>}
            <button type="button" className="student-quick-switch" role="switch" aria-checked={prefs.theme === 'contrast'}
              onClick={() => updatePrefs({ theme: prefs.theme === 'contrast' ? previousThemeRef.current : 'contrast' })}>
              <span>High Contrast</span><span className="ae-control-switch" aria-hidden="true"><span /></span>
            </button>
            <Link className="student-quick-link" to="/accessibility">Open Accessibility Settings <ArrowRight size={14} aria-hidden="true" /></Link>
          </section>}
          <div className="ae-account-row">
            <span className="ae-account-avatar" aria-hidden="true">{initialsForName(user.name)}</span>
            <div className="ae-account-details">
              <strong>{user.name}</strong>
              <span className="ae-account-role">{displayRole}</span>
            </div>
            <button type="button" className="ae-sidebar-signout-btn" onClick={logout} aria-label="Log out" title="Log out">
              <LogOut size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <section className="main-column ae-main-column">
        <header className="topbar ae-topbar">
          <div className="ae-topbar-left">
            <button
              type="button"
              className="icon-button ae-sidebar-toggle"
              onClick={handleSidebarToggle}
              aria-label="Toggle navigation sidebar"
              aria-expanded={mobileNavOpen}
              title={sidebar ? 'Collapse sidebar' : 'Expand sidebar'}
            >
              <span className="ae-desktop-sidebar-icon" aria-hidden="true">
                {sidebar ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
              </span>
              <Menu className="ae-mobile-menu-icon" size={18} aria-hidden="true" />
            </button>
            {location.pathname === '/courses'
              ? <h1 className="ae-topbar-page-title">{breadcrumbTrail.current}</h1>
              : <span className="ae-topbar-page-title">{breadcrumbTrail.current}</span>}
          </div>

          <form className="ae-top-search" onSubmit={handleTopSearch} role="search">
            <Search size={16} className="ae-top-search-icon" aria-hidden="true" />
            <input
              ref={topSearchInputRef}
              type="search"
              aria-label={hasAdminSearch ? 'Search courses, users, or reports' : 'Search courses, lessons, labs'}
              placeholder={hasAdminSearch ? 'Search courses, users, or reports...' : 'Search courses...'}
              value={topSearch}
              onChange={e => {
                const nextVal = e.target.value
                setTopSearch(nextVal)
                if (location.pathname === '/courses') {
                  navigate(nextVal.trim() ? `/courses?q=${encodeURIComponent(nextVal.trim())}` : '/courses', { replace: true })
                }
              }}
            />
            {hasAdminSearch && dashboardSearch && (
              <div className="admin-global-search-results" role="region" aria-label="Search results" aria-live="polite">
                <div className="admin-search-results-heading">
                  <strong>Results for “{dashboardSearch.query}”</strong>
                  <button type="button" onClick={() => { searchRequestRef.current++; setDashboardSearch(null) }} aria-label="Close search results"><X size={16} aria-hidden="true" /></button>
                </div>
                <small className="admin-search-scope">User search covers student accounts.</small>
                {dashboardSearch.loading ? <p>Searching…</p> : dashboardSearch.error ? <p role="alert">{dashboardSearch.error}</p> : dashboardSearch.results.length ? (
                  <ul>{dashboardSearch.results.map(result => (
                    <li key={`${result.kind}-${result.to}`}><Link to={result.to} onClick={() => setDashboardSearch(null)}><span>{result.label}</span><small>{result.kind}</small></Link></li>
                  ))}</ul>
                ) : <p>No matching courses, students, or reports.</p>}
              </div>
            )}
          </form>

          <div className="top-actions ae-top-actions">
            <ThemeColorDropdown value={themeColor} onChange={updateThemeColor} displayMode={prefs.theme} />
            <div className="display-mode-toggle ae-top-display-toggle" role="group" aria-label="Display mode">
              {DISPLAY_MODE_OPTIONS.map(modeOption => (
                <button
                  key={modeOption.id}
                  type="button"
                  className={`display-mode-btn ${prefs.theme === modeOption.id ? 'active' : ''}`}
                  aria-pressed={prefs.theme === modeOption.id}
                  onClick={() => updatePrefs({ theme: modeOption.id })}
                >
                  {modeOption.label}
                </button>
              ))}
            </div>

            <div className="ae-text-size-group" role="group" aria-label="Text size">
              <button
                type="button"
                className="ae-text-size-btn"
                onClick={decreaseFont}
                disabled={currentFontScale <= TEXT_SIZE_STEPS[0]}
                aria-label="Decrease text size"
                title={`Decrease text size (current: ${currentFontScale}%)`}
              >
                A−
              </button>
              <button
                type="button"
                className="ae-text-size-btn"
                onClick={increaseFont}
                disabled={currentFontScale >= TEXT_SIZE_STEPS[TEXT_SIZE_STEPS.length - 1]}
                aria-label="Increase text size"
                title={`Increase text size (current: ${currentFontScale}%)`}
              >
                A+
              </button>
            </div>

            <div className="ae-notif-wrap" ref={notifRef}>
              <button
                type="button"
                className="icon-button ae-notif-btn"
                onClick={() => {
                  const next = !notifOpen
                  setNotifOpen(next)
                  if (next) setNotifSeen(true)
                }}
                aria-label={`Notifications${unreadNotifCount > 0 ? `, ${unreadNotifCount} unread` : ''}`}
                aria-expanded={notifOpen}
                title="Notifications"
              >
                <Bell size={18} />
                {(unreadNotifCount > 0 || (recentActivities.length > 0 && !notifSeen)) && (
                  <span className="ae-notif-dot" aria-hidden="true" />
                )}
              </button>
              {notifOpen && (
                <div className="ae-top-popover ae-notif-popover" role="region" aria-label="Notifications and recent activity">
                  <div className="ae-popover-head">
                    <b>Notifications {unreadNotifCount > 0 ? `(${unreadNotifCount})` : ''}</b>
                    {unreadNotifCount > 0 ? (
                      <button
                        type="button"
                        className="ae-view-all-link"
                        style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 0 }}
                        onClick={markAllNotifsRead}
                      >
                        Mark all read
                      </button>
                    ) : (
                      <Link to="/quizzes" onClick={() => setNotifOpen(false)}>Assessments</Link>
                    )}
                  </div>

                  {notifications.length > 0 && (
                    <div className="ae-notif-list" style={{ marginBottom: recentActivities.length ? '0.65rem' : 0 }}>
                      {notifications.slice(0, 6).map(n => (
                        <Link
                          key={`n-${n.id}`}
                          to={n.link || '/quizzes'}
                          className={`ae-notif-item ae-notif-link ${n.isRead ? '' : 'ae-notif-unread'}`}
                          onClick={() => {
                            if (!n.isRead) markNotifRead(n.id)
                            setNotifOpen(false)
                          }}
                        >
                          <span className="ae-act-icon submitted">
                            <ClipboardCheck size={14} aria-hidden="true" />
                          </span>
                          <div>
                            <b>{n.title}</b>
                            {n.message && <small className="ae-notif-course">{n.message}</small>}
                            <small>
                              {n.courseTitle ? `${n.courseTitle} · ` : ''}
                              {formatRelativeTime(n.createdAt)}
                            </small>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {recentActivities.length > 0 && (
                    <>
                      <div className="ae-popover-head" style={{ marginTop: notifications.length ? '0.35rem' : 0 }}>
                        <b>Recent Activity</b>
                        <Link to="/progress" onClick={() => setNotifOpen(false)}>View All</Link>
                      </div>
                      <div className="ae-notif-list">
                        {recentActivities.slice(0, 4).map((act, idx) => (
                          <Link
                            key={act.id || idx}
                            to={act.link || '/progress'}
                            className="ae-notif-item ae-notif-link"
                            onClick={() => setNotifOpen(false)}
                          >
                            <span className={`ae-act-icon ${act.type}`}>
                              {act.type === 'completed' ? (
                                <Check size={14} />
                              ) : act.type === 'started' ? (
                                <Play size={13} />
                              ) : act.type === 'submitted' ? (
                                <Upload size={13} />
                              ) : (
                                <BookOpen size={14} />
                              )}
                            </span>
                            <div>
                              <b>{act.label || `${act.type}: ${act.title}`}</b>
                              {act.courseTitle && <small className="ae-notif-course">{act.courseTitle}</small>}
                              <small>{formatRelativeTime(act.timestamp)}</small>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </>
                  )}

                  {notifications.length === 0 && recentActivities.length === 0 && (
                    <p className="muted small-text">No notifications yet.</p>
                  )}
                </div>
              )}
            </div>

            <div className="ae-top-profile-wrap" ref={profileRef}>
              <button
                type="button"
                className="ae-top-avatar-btn"
                onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                aria-expanded={profileMenuOpen}
                aria-label={`Account menu for ${user.name}`}
              >
                <span className="avatar small ae-top-avatar">{initialsForName(user.name)}</span>
                <span className="ae-top-user-meta">
                  <b>{user.name}</b>
                  <small>{displayRole}</small>
                </span>
                <ChevronDown size={15} className="ae-top-user-caret" aria-hidden="true" />
              </button>
              {profileMenuOpen && (
                <div className="ae-top-popover ae-user-popover" role="menu">
                  <div className="ae-popover-head">
                    <div>
                      <b>{user.name}</b>
                      <small className="muted" style={{ display: 'block' }}>{user.email}</small>
                    </div>
                  </div>
                  <Link to="/progress" className="ae-menu-item" onClick={() => setProfileMenuOpen(false)}>
                    <BarChart3 size={15} /> My Progress
                  </Link>
                  <Link to="/accessibility" className="ae-menu-item" onClick={() => setProfileMenuOpen(false)}>
                    <Accessibility size={15} /> Accessibility Settings
                  </Link>
                  <button type="button" className="ae-menu-item ae-logout-item" onClick={logout}>
                    <LogOut size={15} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {prefs.keyboardPrompts && (
          <div className="ae-keyboard-prompts" role="note">
            Keyboard shortcuts: Ctrl+K search · Alt+/ accessibility · Esc close menus
          </div>
        )}
        <main
          id="main-content"
          className={`page-content ae-page-content ${location.pathname === '/quizzes' ? 'ae-quizzes-main' : ''} ${location.pathname === '/accessibility' ? 'a11y-main' : ''} ${location.pathname === '/calendar' ? 'calendar-main' : ''} ${location.pathname === '/courses' ? 'ae-catalog-main' : ''} ${location.pathname === '/admin/certificates' ? 'certificate-main' : ''} ${sidebarRole === 'student' && location.pathname.startsWith('/student/') ? 'student-main' : ''} ${['/my-courses', '/calendar', '/admin', '/admin/reports', '/admin/certificates', '/progress'].includes(location.pathname) || (sidebarRole === 'admin' && ['/', '/dashboard'].includes(location.pathname)) ? 'simple-main' : ''}`}
        >
          <Routes>
            <Route path="/" element={<Navigate to={dashboardPath} replace />} />
            <Route path="/dashboard" element={<AdminRoute user={user}><AdminDashboard /></AdminRoute>} />
            <Route path="/student/dashboard" element={<StudentRoute user={user}><Dashboard user={user} onTaskCount={setWeeklyTaskCount} /></StudentRoute>} />
            <Route path="/student/certificates" element={<StudentRoute user={user}><StudentCertificates /></StudentRoute>} />
            <Route path="/student/profile" element={<StudentRoute user={user}><StudentProfile user={user} /></StudentRoute>} />
            <Route path="/student/support" element={<StudentRoute user={user}><StudentSupport /></StudentRoute>} />
            <Route path="/courses" element={<Courses notify={notify} />} />
            <Route path="/my-courses" element={<MyCourses />} />
            <Route path="/quizzes" element={<QuizzesPage user={user} notify={notify} />} />
            <Route
              path="/quizzes/:id/manage"
              element={<AdminRoute user={user}><QuizAdminBuilder notify={notify} /></AdminRoute>}
            />
            <Route path="/quizzes/:id/take" element={<QuizTakePage notify={notify} />} />
            <Route path="/quiz-attempts/:attemptId/results" element={<QuizResultsPage />} />
            <Route
              path="/quiz-attempts/:attemptId/grade"
              element={<AdminRoute user={user}><AdminGradeAttemptPage notify={notify} /></AdminRoute>}
            />
            <Route path="/calendar" element={<CalendarPage user={user} notify={notify} />} />
            <Route path="/course/:id" element={<CourseDetail notify={notify} />} />
            <Route path="/lesson/:id" element={<Lesson notify={notify} speechPrefs={speechPrefs} />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/accessibility" element={<AccessibilityPage prefs={prefs} updatePrefs={updatePrefs} speechPrefs={speechPrefs} updateSpeechPrefs={updateSpeechPrefs} themeColor={themeColor} updateThemeColor={updateThemeColor} notify={notify} syncStatus={syncStatus} />} />
            <Route path="/admin" element={<AdminRoute user={user}><Admin notify={notify} /></AdminRoute>} />
            <Route path="/admin/students" element={<AdminRoute user={user}><Students notify={notify} /></AdminRoute>} />
            <Route path="/admin/certificates" element={<AdminRoute user={user}><CertificatesPage notify={notify} /></AdminRoute>} />
            <Route path="/admin/reports" element={<AdminRoute user={user}><AdminReports /></AdminRoute>} />
            <Route path="/students" element={<AdminRoute user={user}><Students notify={notify} /></AdminRoute>} />
            <Route path="*" element={<Navigate to={dashboardPath} replace />} />
          </Routes>
        </main>
      </section>
    </div>
  )
}

function PageHeading({ eyebrow, title, description, action }) {
  return <PageHeader className="page-heading ae-page-heading" eyebrow={eyebrow} title={title} subtitle={description} action={action} />
}

function OverallProgressRing({ rate = 0, completed = 0, total = 60 }) {
  const safeRate = Math.min(100, Math.max(0, Number(rate) || 0))
  const radius = 44
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (safeRate / 100) * circumference

  return (
    <section className="ae-dash-panel ae-overall-progress-card" aria-labelledby="overall-progress-heading">
      <h2 id="overall-progress-heading" className="ae-side-card-title">Overall Course Progress</h2>
      <div className="ae-overall-ring-wrap">
        <div className="ae-ring-graphic" role="img" aria-label={`Overall course progress ${safeRate} percent`}>
          <svg viewBox="0 0 110 110" className="ae-ring-svg">
            <circle
              cx="55"
              cy="55"
              r={radius}
              fill="none"
              stroke="var(--bg-muted)"
              strokeWidth="10"
            />
            <circle
              cx="55"
              cy="55"
              r={radius}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 55 55)"
            />
          </svg>
          <div className="ae-ring-center">
            <strong>{safeRate}%</strong>
          </div>
        </div>
        <div className="ae-ring-Copy">
          <strong className="ae-ring-fraction">{completed} / {total || 60}</strong>
          <span>Lessons Completed</span>
        </div>
      </div>
    </section>
  )
}

function DashboardMiniCalendar({ events = [] }) {
  const navigate = useNavigate()
  const todayKey = useMemo(() => toDateKey(new Date()), [])
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [monthEvents, setMonthEvents] = useState(events)

  useEffect(() => {
    const year = monthCursor.getFullYear()
    const month = monthCursor.getMonth()
    const startKey = toDateKey(new Date(year, month, 1))
    const endKey = toDateKey(new Date(year, month + 1, 0))
    let cancelled = false
    api
      .get('/calendar/events', { params: { start: startKey, end: endKey } })
      .then(res => {
        if (!cancelled && Array.isArray(res.data)) setMonthEvents(res.data)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [monthCursor])

  const eventCountByDate = useMemo(() => {
    const map = new Map()
    for (const ev of monthEvents) {
      const k = getEventDateKey(ev.startTime)
      map.set(k, (map.get(k) || 0) + 1)
    }
    return map
  }, [monthEvents])

  const cells = useMemo(
    () => buildMonthGrid(monthCursor.getFullYear(), monthCursor.getMonth(), todayKey),
    [monthCursor, todayKey]
  )

  const monthLabel = monthCursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  const shiftMonth = delta => {
    setMonthCursor(prev => new Date(prev.getFullYear(), prev.getMonth() + delta, 1))
  }

  return (
    <section className="ae-dash-panel ae-rail-card ae-mini-cal-card" aria-labelledby="mini-cal-heading">
      <div className="ae-mini-cal-head">
        <div className="ae-dash-panel-title">
          <CalendarDays size={17} className="ae-panel-title-icon" aria-hidden="true" />
          <h2 id="mini-cal-heading">{monthLabel}</h2>
        </div>
        <div className="ae-mini-cal-nav" role="group" aria-label="Change calendar month">
          <button
            type="button"
            className="icon-button ae-mini-cal-btn"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            title="Previous month"
          >
            <ChevronLeft size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button ae-mini-cal-btn"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            title="Next month"
          >
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="ae-mini-cal-weekdays" aria-hidden="true">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
          <span key={d}>{d}</span>
        ))}
      </div>

      <div className="ae-mini-cal-grid" role="grid" aria-label={`Mini calendar for ${monthLabel}`}>
        {cells.map(cell => {
          const count = eventCountByDate.get(cell.dateKey) || 0
          return (
            <button
              key={cell.dateKey}
              type="button"
              className={`ae-mini-cal-day ${cell.inMonth ? '' : 'outside'} ${cell.isToday ? 'is-today' : ''} ${
                count > 0 ? 'has-event' : ''
              }`}
              onClick={() => navigate(`/calendar?date=${cell.dateKey}`)}
              aria-label={`${parseDateKey(cell.dateKey).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric'
              })}${cell.isToday ? ', Today' : ''}${count > 0 ? `, ${count} scheduled ${count === 1 ? 'event' : 'events'}` : ''}`}
              title={count > 0 ? `${count} scheduled ${count === 1 ? 'event' : 'events'}` : undefined}
            >
              <span>{cell.dayNumber}</span>
              {count > 0 && <i className="ae-mini-cal-dot" aria-hidden="true" />}
            </button>
          )
        })}
      </div>

      <div className="ae-mini-cal-foot">
        <Link to="/calendar" className="ae-view-all-link">
          Open Full Calendar <ArrowRight size={13} aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}

function formatDueBadge(dateStr, fallbackTop, fallbackBottom, fallbackDueText) {
  if (dateStr) {
    const key = getEventDateKey(dateStr)
    const parsed = key ? parseDateKey(key) : null
    if (parsed && !Number.isNaN(parsed.getTime())) {
      const month = parsed.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()
      const day = String(parsed.getDate()).padStart(2, '0')
      const now = new Date()
      const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const targetMid = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate())
      const diffDays = Math.round((targetMid - todayMid) / 86400000)
      const dueText =
        diffDays < 0
          ? 'Overdue'
          : diffDays === 0
          ? 'Due today'
          : diffDays === 1
          ? 'Due tomorrow'
          : `Due in ${diffDays} days`
      return { month, day, dueText }
    }
  }
  return {
    month: fallbackTop || 'TASK',
    day: fallbackBottom || '01',
    dueText: fallbackDueText || 'Active task'
  }
}

function DashboardChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="admin-chart-tooltip">
      <strong>{label}</strong>
      <ul>{payload.map(item => (
        <li key={item.dataKey}>
          <span className="admin-chart-tooltip-dot" style={{ backgroundColor: item.stroke }} aria-hidden="true" />
          {item.name}: <strong>{item.value}</strong>
        </li>
      ))}</ul>
    </div>
  )
}

function AdminDashboard() {
  const [courses, setCourses] = useState(null)
  const [overview, setOverview] = useState(null)
  const [certificateSummary, setCertificateSummary] = useState(null)
  const [certificateError, setCertificateError] = useState(false)
  const [error, setError] = useState('')
  const [exportError, setExportError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [retry, setRetry] = useState(0)
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    let requestId = 0
    const load = () => {
      const currentRequest = ++requestId
      Promise.all([api.get('/admin/courses'), api.get('/admin/dashboard')])
        .then(([courseResponse, overviewResponse]) => {
          if (!Array.isArray(courseResponse.data) || !courseResponse.data.every(course =>
            Number.isFinite(course.id) &&
            typeof course.title === 'string' &&
            ['moduleCount', 'lessonCount', 'enrollments'].every(field => Number.isFinite(course[field]))
          )) throw new Error('Unexpected dashboard response')
          if (active && currentRequest === requestId) {
            setCourses(courseResponse.data)
            setOverview(overviewResponse.data)
            setError('')
          }
        })
        .catch(() => {
          if (active && currentRequest === requestId) setError('The platform overview could not be loaded. Please try again.')
        })
      api.get('/admin/certificates/summary')
        .then(response => {
          if (!['eligible', 'pending', 'issued'].every(key => Number.isFinite(response.data?.[key]))) throw new Error('Unexpected certificate summary')
          if (active && currentRequest === requestId) {
            setCertificateSummary(response.data)
            setCertificateError(false)
          }
        })
        .catch(() => {
          if (active && currentRequest === requestId) setCertificateError(true)
        })
    }
    const refresh = () => { if (document.visibilityState === 'visible') load() }
    load()
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, 30000)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
      window.clearInterval(timer)
    }
  }, [retry])

  if (error) return <PageError message={error} onRetry={() => setRetry(value => value + 1)} />
  if (!courses || !overview) return <PageSkeleton variant="dashboard" />

  const openEditor = courseId => navigate('/admin', { state: { courseAction: 'edit', courseId } })
  const createCourse = () => navigate('/admin', { state: { courseAction: 'create' } })
  const exportReport = async () => {
    setExporting(true)
    setExportError('')
    try {
      const response = await api.get('/admin/reports/export', {
        params: { format: 'csv', type: 'student-progress', range: '30d' },
        responseType: 'blob'
      })
      const url = URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'accessease-student-progress.csv'
      document.body.append(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch {
      setExportError('The report could not be exported. Please try again.')
    } finally {
      setExporting(false)
    }
  }
  const countLabel = (count, singular) => `${count} ${singular}${count === 1 ? '' : 's'}`
  const signed = value => `${value >= 0 ? '+' : ''}${value}`
  const trendValues = overview.trendValues
  const kpis = [
    { label: 'Active students', value: overview.stats.activeStudents, detail: `${signed(trendValues.newStudents)} new in 30 days`, trend: trendValues.newStudents, icon: Users, tone: 'students' },
    {
      label: 'Published courses',
      value: overview.stats.publishedCourses,
      detail: `${countLabel(overview.stats.modules, 'module')} · ${countLabel(overview.stats.lessons, 'lesson')}`,
      icon: BookOpenCheck, tone: 'courses'
    },
    { label: 'Enrollments', value: overview.stats.enrollments, detail: `${signed(trendValues.enrollmentChange)} vs prior 30 days`, trend: trendValues.enrollmentChange, icon: GraduationCap, tone: 'enrollments' },
    { label: 'Average completion', value: `${overview.stats.avgCompletion}%`, detail: trendValues.completionChange === null ? 'No prior comparison' : `${signed(trendValues.completionChange)} pp est. vs 30 days ago`, trend: trendValues.completionChange, icon: Activity, tone: 'completion' }
  ]
  const accessLabels = {
    high_contrast: 'High contrast',
    large_text: 'Text size above 125%',
    text_to_speech: 'Text-to-speech',
    keyboard: 'Keyboard-only navigation'
  }
  const weekTableRows = overview.weekly || []

  return (
    <div className="simple-page ae-admin-dashboard admin-analytics-page">
      <header className="simple-heading ae-admin-dashboard-header">
        <div>
          <h1>Dashboard</h1>
          <p>Platform overview · last 30 days</p>
        </div>
        <div className="admin-dashboard-header-actions">
          <button type="button" className="simple-secondary" onClick={exportReport} disabled={exporting}>
            <Download size={16} aria-hidden="true" /> {exporting ? 'Exporting…' : 'Export report'}
          </button>
          <button type="button" className="simple-primary" onClick={createCourse}>
            <Plus size={16} aria-hidden="true" /> Add new course
          </button>
        </div>
      </header>
      {exportError && <p role="alert" className="admin-inline-error">{exportError}</p>}

      <section className="admin-kpi-grid" aria-label="Platform key performance indicators">
        {kpis.map(({ label, value, detail, trend, icon: Icon, tone }) => (
          <article className={`admin-kpi-card admin-kpi-${tone}`} key={label}>
            <span className="admin-kpi-icon" aria-hidden="true"><Icon size={20} /></span>
            <p>{label}</p>
            <strong>{value}</strong>
            {tone === 'completion' && <progress className="admin-kpi-progress" value={overview.stats.avgCompletion} max="100" aria-label={`Average completion: ${overview.stats.avgCompletion}%`} />}
            <span className={`admin-kpi-trend ${trend < 0 ? 'is-negative' : trend != null ? 'is-positive' : ''}`}>{trend != null && (trend < 0 ? <TrendingDown size={12} aria-hidden="true" /> : <TrendingUp size={12} aria-hidden="true" />)}{detail}</span>
          </article>
        ))}
      </section>

      <div className="admin-analytics-grid admin-dashboard-columns">
        <div className="admin-dashboard-left">
        <section className="admin-panel admin-chart-panel" aria-labelledby="admin-chart-title">
          <div className="admin-panel-heading">
            <div>
              <h2 id="admin-chart-title">Enrollments and lesson completions</h2>
            </div>
          </div>
          {weekTableRows.length ? (
            <div className="admin-chart-wrap" role="img" aria-label="Line chart showing weekly enrollments and lesson completions. A data table follows as a text alternative.">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weekTableRows} margin={{ top: 12, right: 12, bottom: 4, left: -18 }}>
                  <defs>
                    <linearGradient id="dashboard-enrollments-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--dashboard-chart-primary)" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="var(--dashboard-chart-primary)" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="dashboard-completions-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--dashboard-chart-secondary)" stopOpacity={0.16} />
                      <stop offset="100%" stopColor="var(--dashboard-chart-secondary)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="var(--muted)" tick={{ fill: 'var(--muted)', fontSize: '0.85rem' }} />
                  <YAxis allowDecimals={false} stroke="var(--muted)" tick={{ fill: 'var(--muted)', fontSize: '0.85rem' }} />
                  <Tooltip content={<DashboardChartTooltip />} />
                  <Legend verticalAlign="top" align="right" formatter={value => <span style={{ color: 'var(--muted)' }}>{value}</span>} />
                  <Area type="monotone" dataKey="enrollments" name="Enrollments" stroke="var(--dashboard-chart-primary)" strokeWidth={2.5} fill="url(#dashboard-enrollments-fill)" dot={{ r: 3 }} />
                  <Area type="monotone" dataKey="completions" name="Lesson completions" stroke="var(--dashboard-chart-secondary)" strokeWidth={2.5} strokeDasharray="5 3" fill="url(#dashboard-completions-fill)" dot={{ r: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="admin-empty-note">No weekly activity is available yet.</p>}
          <Link className="admin-chart-report-link" to="/admin/reports?type=activity-log&range=all">+ View detailed report</Link>
          <details className="admin-chart-data">
            <summary>View chart data table</summary>
            <div className="simple-table-wrap">
              <table className="simple-table">
                <caption>Weekly enrollments and lesson completions for the last 8 weeks</caption>
                <thead><tr><th scope="col">Week</th><th scope="col">Enrollments</th><th scope="col">Lesson completions</th></tr></thead>
                <tbody>{weekTableRows.map(week => (
                  <tr key={week.start}><th scope="row">{week.label}</th><td>{week.enrollments}</td><td>{week.completions}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </details>
        </section>
        <section className="admin-panel" aria-labelledby="admin-dashboard-courses">
          <div className="admin-panel-heading">
            <h2 id="admin-dashboard-courses">Courses</h2>
            <Link className="admin-manage-action" to="/admin"><Settings size={15} aria-hidden="true" /> Manage courses</Link>
          </div>
          <div className="simple-table-wrap admin-dashboard-course-wrap" role="region" aria-label="Courses table. Scroll horizontally to view all columns." tabIndex="0">
            <table className="simple-table admin-dashboard-course-table">
              <caption>First five courses: enrollment and completion overview</caption>
              <thead><tr><th scope="col">Course</th><th scope="col">Students</th><th scope="col">Completion</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
              <tbody>
                {courses.length === 0 ? (
                  <tr><td colSpan={5}>No courses yet. Add a course to get started.</td></tr>
                ) : courses.slice(0, 5).map(course => (
                  <tr key={course.id}>
                    <th scope="row">
                      <span className="admin-course-name">{course.title}</span>
                      <small className="admin-course-details">{course.category || 'Uncategorized'} · {countLabel(course.moduleCount, 'module')} · {countLabel(course.lessonCount, 'lesson')}</small>
                    </th>
                    <td>{course.studentCount ?? course.enrollments}</td>
                    <td><div className="admin-progress-cell">
                      <progress value={course.completionRate || 0} max="100" aria-label={`${course.title}: ${course.completionRate || 0}% completion`} />
                      <span>{course.completionRate || 0}%</span>
                    </div></td>
                    <td><span className={`admin-status-chip ${course.status === 'Published' ? 'is-published' : 'is-draft'}`}>{course.status}</span></td>
                    <td><div className="admin-course-actions">
                      <button type="button" className="admin-text-action admin-edit-action" onClick={() => openEditor(course.id)} aria-label={`Edit ${course.title}`}>Edit</button>
                      <Link className="admin-text-action" to={`/course/${course.id}`} aria-label={`View ${course.title}`}>View</Link>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        </div>
        <div className="admin-dashboard-right">
        <section className="admin-panel" aria-labelledby="admin-certificate-title">
          <div className="admin-panel-heading">
            <h2 id="admin-certificate-title">Certificate Eligibility &amp; Issuance</h2>
            <Link className="admin-manage-action" to="/admin/certificates"><Settings size={15} aria-hidden="true" /> Manage eligibility</Link>
          </div>
          {certificateError ? <p role="alert">Certificate summary could not be loaded. <button type="button" className="admin-text-action" onClick={() => setRetry(value => value + 1)}>Try again</button></p>
            : certificateSummary ? <p><strong>{certificateSummary.eligible}</strong> eligible · {certificateSummary.pending} pending review · {certificateSummary.issued} issued</p>
              : <p role="status">Loading certificate summary…</p>}
        </section>
        <section className="admin-panel" aria-labelledby="admin-attention-title">
          <div className="admin-panel-heading">
            <h2 id="admin-attention-title">Needs attention</h2>
            <span className="admin-attention-count">{countLabel(overview.needsAttention?.length || 0, 'student')}</span>
          </div>
          {overview.needsAttention?.length ? (
            <ul className="admin-attention-list">
              {overview.needsAttention.map(student => (
                <li key={`${student.id}-${student.reason}`}>
                  <span className="admin-person-avatar" aria-hidden="true">{initialsForName(student.name)}</span>
                  <div><strong>{student.name}</strong><span>{student.reason}</span></div>
                  <strong>{student.progress}%</strong>
                </li>
              ))}
            </ul>
          ) : <p className="admin-empty-note">All students are on track.</p>}
        </section>
        <section className="admin-panel" aria-labelledby="admin-activity-title">
          <div className="admin-panel-heading"><h2 id="admin-activity-title">Recent activity</h2><Link to="/admin/reports?type=activity-log&range=all">View all</Link></div>
          {overview.recentActivity?.length ? (
            <ol className="admin-activity-list">
              {overview.recentActivity.slice(0, 4).map(activity => (
                <li key={activity.id}>
                  <span className="admin-person-avatar" aria-hidden="true">{initialsForName(activity.name)}</span>
                  <div>
                    <div className="admin-activity-action">
                      <strong>{activity.name}</strong>{' '}
                      {activity.kind === 'completed' && activity.count === 1 ? (
                        <span className="admin-activity-completion">completed <span className="admin-activity-lesson" title={activity.lessonTitle} tabIndex="0">{activity.lessonTitle}</span></span>
                      ) : <span>{activity.label}</span>}
                    </div>
                    <small>{activity.courseTitle} · {formatActivityDate(activity.timestamp)} (UTC)</small>
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="admin-empty-note">No recent enrollment or lesson completion activity.</p>}
        </section>
        <section className="admin-panel admin-accessibility-panel" aria-labelledby="admin-accessibility-title">
          <div className="admin-panel-heading">
            <div>
              <h2 id="admin-accessibility-title">Accessibility in use</h2>
            </div>
            <span className="admin-subtle-count">Last 30 days</span>
          </div>
          {overview.accessibility?.length ? (
            <ul className="admin-accessibility-list">
              {overview.accessibility.map(item => (
                <li key={item.feature}>
                  <span>{accessLabels[item.feature] || item.label}</span>
                  <progress value={item.percentage} max="100" aria-label={`${accessLabels[item.feature] || item.label}: ${item.percentage}% of active students`} />
                  <strong>{item.percentage}%</strong>
                </li>
              ))}
            </ul>
          ) : <p className="admin-empty-note">Accessibility usage data is not available yet.</p>}
        </section>
        </div>
      </div>
    </div>
  )
}

function StudentProfile({ user }) {
  return <div className="student-page">
    <header><h1>My Profile</h1><p>Your account details.</p></header>
    <section className="student-card" aria-label="Account details">
      <p><strong>Full name:</strong> {user.name}</p>
      <p><strong>Email:</strong> {user.email}</p>
      <p><strong>Role:</strong> Student</p>
    </section>
  </div>
}

function StudentSupport() {
  return <div className="student-page">
    <header><h1>Support &amp; Help</h1><p>Find help with learning and accessibility.</p></header>
    <section className="student-card">
      <h2>Getting started</h2>
      <p>Browse the <Link to="/courses">Course Library</Link> to enroll, then continue from My Courses.</p>
      <h2>Accessibility</h2>
      <p>Use <Link to="/accessibility">Accessibility Tools</Link> to adjust text, display mode, and lesson speech.</p>
      <h2>Account help</h2>
      <p>Contact your AccessEase administrator for account or password assistance.</p>
    </section>
  </div>
}

function Dashboard({ user, onTaskCount }) {
  const [data, setData] = useState(null)
  const [progressMeta, setProgressMeta] = useState(null)
  const [upcomingCalEvents, setUpcomingCalEvents] = useState([])
  const [upcomingQuizzes, setUpcomingQuizzes] = useState([])
  const [announcements, setAnnouncements] = useState([])
  const [announcementError, setAnnouncementError] = useState(false)
  const [insights, setInsights] = useState(null)
  const [activeCourseDetail, setActiveCourseDetail] = useState(null)
  const [lastAccessedLessonId, setLastAccessedLessonId] = useState(null)
  const [courseFilter, setCourseFilter] = useState('all')
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const requestRef = useRef(0)

  const load = () => {
    const requestId = ++requestRef.current
    setError('')
    const todayStart = toDateKey(new Date())
    Promise.all([
      api.get('/dashboard'),
      api.get('/progress'),
      api.get('/calendar/events', { params: { start: todayStart } }),
      api.get('/quizzes'),
      api.get('/student/dashboard-insights'),
      api.get('/notifications').then(response => ({ data: response.data }), () => ({ error: true }))
    ])
      .then(async ([dashRes, progRes, calRes, quizRes, insightsRes, notifRes]) => {
        const dashData = dashRes.data
        if (!Array.isArray(insightsRes.data?.weekly) || !Array.isArray(insightsRes.data?.achievements)) throw new Error('Unexpected dashboard insights')
        const enrolled = dashData?.recent || []

        // Determine student's actual last accessed lesson from recent activity
        const recentStarted = (dashData?.activities || []).find(a => a.type === 'started' && a.link?.startsWith('/lesson/'))
        const recentLessonId = recentStarted ? Number(recentStarted.link.replace('/lesson/', '')) : null
        const recentCourseMatch = recentStarted?.courseTitle
          ? enrolled.find(c => c.title === recentStarted.courseTitle)
          : null

        const targetCourse =
          recentCourseMatch ||
          enrolled.find(c => c.learningStatus === 'In Progress') ||
          enrolled.find(c => c.progress < 100) ||
          enrolled[0] ||
          null

        let courseDetail = null
        if (targetCourse?.id) {
          courseDetail = (await api.get(`/courses/${targetCourse.id}`)).data
        }
        if (requestId !== requestRef.current) return

        const nowIso = toNowIsoLocal()
        const realUpcomingCal = (Array.isArray(calRes?.data) ? calRes.data : []).filter(ev => ev.endTime >= nowIso)
        const realUpcomingQuizzes = (Array.isArray(quizRes?.data) ? quizRes.data : []).filter(
          q => q.status === 'Published' && (q.studentStatus === 'available' || q.studentStatus === 'in_progress' || q.availability === 'upcoming')
        )
        const allNotifs = Array.isArray(notifRes.data?.notifications) ? notifRes.data.notifications : []

        setData(dashData)
        if (progRes?.data) setProgressMeta(progRes.data)
        setUpcomingCalEvents(realUpcomingCal)
        setUpcomingQuizzes(realUpcomingQuizzes)
        setAnnouncements(allNotifs.slice(0, 4))
        setAnnouncementError(Boolean(notifRes.error))
        setInsights(insightsRes.data)
        setActiveCourseDetail(courseDetail)
        setLastAccessedLessonId(recentLessonId)
      })
      .catch(err => {
        if (requestId === requestRef.current) setError(err.response?.data?.error || 'Your dashboard could not be loaded. Check your connection and try again.')
      })
  }

  useEffect(() => {
    load()
    return () => { requestRef.current++ }
  }, [])

  // Compute deduplicated task count before early returns so top header greeting stays in sync
  const assignmentsTotal = progressMeta?.stats?.assignmentsTotal || 0
  const assignmentsCompleted = progressMeta?.stats?.assignmentsCompleted || 0
  const pendingLabs = Math.max(assignmentsTotal - assignmentsCompleted, 0)
  const calQuizIds = new Set(upcomingCalEvents.map(e => e.quizId).filter(Boolean))
  const extraUpcomingQuizzes = upcomingQuizzes.filter(q => !calQuizIds.has(q.id))
  const upcomingTaskCount = pendingLabs + upcomingCalEvents.length + extraUpcomingQuizzes.length

  useEffect(() => {
    if (data && typeof onTaskCount === 'function') {
      onTaskCount(upcomingTaskCount)
    }
  }, [data, upcomingTaskCount, onTaskCount])

  if (error) return <PageError message={error} onRetry={load} />
  if (!data || !insights) return <PageSkeleton variant="dashboard" />

  const enrolledCourses = data.recent || []

  const activeCourse =
    (activeCourseDetail ? enrolledCourses.find(c => c.id === activeCourseDetail.id) : null) ||
    enrolledCourses.find(c => c.learningStatus === 'In Progress') ||
    enrolledCourses.find(c => c.progress < 100) ||
    enrolledCourses[0] ||
    null

  const targetLesson =
    (lastAccessedLessonId && activeCourseDetail?.lessons?.find(l => l.id === lastAccessedLessonId)) ||
    activeCourseDetail?.lessons?.find(l => l.id === activeCourse?.nextLessonId) ||
    activeCourseDetail?.lessons?.find(l => !l.completed) ||
    activeCourseDetail?.lessons?.[0] ||
    null

  const continueUrl = targetLesson
    ? `/lesson/${targetLesson.id}`
    : activeCourse?.nextLessonId
    ? `/lesson/${activeCourse.nextLessonId}`
    : activeCourse
    ? `/course/${activeCourse.id}`
    : '/courses'

  const inProgressCourses = enrolledCourses.filter(c => c.learningStatus === 'In Progress')
  const completedCourses = enrolledCourses.filter(c => c.learningStatus === 'Completed')

  const filteredEnrolled =
    courseFilter === 'in-progress'
      ? inProgressCourses
      : courseFilter === 'completed'
      ? completedCourses
      : enrolledCourses

  const labItems = (progressMeta?.courses || [])
    .filter(c => c.assignmentsTotal > 0 && c.assignmentsCompleted < c.assignmentsTotal)
    .map(c => ({
      courseId: c.id,
      courseTitle: c.title,
      completed: c.assignmentsCompleted || 0,
      total: c.assignmentsTotal || 0
    }))

  const activeLab = activeCourseDetail?.assignments?.find(a => a.submissionStatus !== 'Completed') || null

  const upcomingList = [
    ...upcomingCalEvents.slice(0, 3).map(ev => {
      const meta = getEventTypeMeta(ev.eventType)
      const badge = formatDueBadge(ev.startTime, 'EVT', '01', formatTime12h(getEventTimePart(ev.startTime)))
      return {
        key: `cal-${ev.id}`,
        title: ev.title,
        dueText: `${badge.dueText} · ${formatTime12h(getEventTimePart(ev.startTime))}`,
        month: badge.month,
        day: badge.day,
        tag: meta.shortLabel,
        to: ev.quizId
          ? user.role === 'admin'
            ? `/quizzes/${ev.quizId}/manage`
            : `/quizzes/${ev.quizId}/take`
          : `/calendar?date=${getEventDateKey(ev.startTime)}`
      }
    }),
    ...extraUpcomingQuizzes.slice(0, 2).map((q, idx) => {
      const badge = formatDueBadge(
        q.dueDate,
        'QUIZ',
        String(idx + 1).padStart(2, '0'),
        `${q.courseTitle} · ${q.questionCount} questions`
      )
      return {
        key: `quiz-${q.id}`,
        title: q.title,
        dueText: q.dueDate ? `${badge.dueText} · ${q.courseTitle}` : badge.dueText,
        month: badge.month,
        day: badge.day,
        tag: 'Quiz',
        to: `/quizzes/${q.id}/take`
      }
    }),
    ...(activeLab && activeCourse
      ? [
          {
            key: `lab-active-${activeLab.id}`,
            title: activeLab.title,
            dueText: `${activeCourse.title} · ${activeLab.submissionStatus || 'Not Started'}`,
            month: 'LAB',
            day: '01',
            tag: 'Lab',
            to: `/course/${activeCourse.id}#assignments-heading`
          }
        ]
      : []),
    ...labItems
      .filter(item => !activeLab || item.courseId !== activeCourse?.id)
      .map((item, idx) => ({
        key: `lab-${item.courseId}`,
        title: item.courseTitle,
        dueText: `${item.completed} of ${item.total} ${item.total === 1 ? 'lab' : 'labs'} completed`,
        month: 'LAB',
        day: String(idx + (activeLab ? 2 : 1)).padStart(2, '0'),
        tag: 'Lab',
        to: `/course/${item.courseId}#assignments-heading`
      }))
  ]
    .slice(0, 4)

  const greetingName = user.name || 'Student'
  const resumeAction = !activeCourse ? 'Browse courses' : activeCourse.progress >= 100 ? 'Review course' : activeCourse.learningStatus === 'Not Started' ? 'Start course' : 'Resume lesson'
  const resumeLabel = targetLesson
    ? targetLesson.title
    : activeCourse
    ? activeCourse.title
    : 'Explore Course Library'

  return (
    <div className="ae-dashboard ae-p2-dashboard">
      <PageHeader
        as="section"
        id="dashboard-hero-heading"
        className="ae-dashboard-welcome"
        title={`Welcome back, ${user.role === 'admin' ? 'AccessEase Admin' : greetingName}`}
        subtitle={`${upcomingTaskCount} upcoming ${upcomingTaskCount === 1 ? 'task' : 'tasks'}.`}
      />

      <Card as="section" className="ae-dashboard-continue" aria-label="Continue learning">
        <div className="ae-dashboard-continue-copy">
          <span className="ae-dashboard-eyebrow">CONTINUE WHERE YOU LEFT OFF</span>
          <h2>{resumeLabel}</h2>
          <div
            className="ae-dashboard-progress"
            role="progressbar"
            aria-valuenow={Math.min(100, Math.max(0, Number(activeCourse?.progress) || 0))}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${activeCourse?.title || 'Course'} completion`}
          >
            <span style={{ width: `${Math.min(100, Math.max(0, Number(activeCourse?.progress) || 0))}%` }} />
          </div>
        </div>
        <div className="ae-dashboard-continue-action">
          <Button
            className="ae-p2-resume-btn"
            onClick={() => navigate(continueUrl)}
            title={`${resumeAction}: ${resumeLabel}`}
          >
            <Play size={14} aria-hidden="true" />
            <span>{resumeAction}</span>
          </Button>
        </div>
      </Card>

      <StatsStrip
        className="ae-dashboard-stats"
        label="Learning overview statistics"
        items={[
          { value: data.stats.courses, label: 'Courses' },
          { value: `${data.stats.completed} / ${data.stats.totalLessons || 0}`, label: 'Lessons done' },
          { value: `${data.stats.rate}%`, label: 'Overall progress' },
          { value: upcomingTaskCount, label: 'Pending tasks' }
        ]}
      />

      <div className="ae-p2-body">
        <section className="ae-p2-courses-section" aria-labelledby="dash-my-courses-heading">
          <div className="ae-p2-section-head">
            <div className="ae-p2-section-title-group">
              <h2 id="dash-my-courses-heading">Enrolled courses</h2>
              {enrolledCourses.length > 0 && (
                <div className="ae-inline-pills" role="tablist" aria-label="Filter enrolled courses">
                  {[
                    { id: 'all', label: `All (${enrolledCourses.length})` },
                    { id: 'in-progress', label: `In Progress (${inProgressCourses.length})` },
                    { id: 'completed', label: `Completed (${completedCourses.length})` }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={courseFilter === tab.id}
                      className={`ae-inline-pill ${courseFilter === tab.id ? 'active' : ''}`}
                      onClick={() => setCourseFilter(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Link to="/my-courses" className="ae-view-all-link">
              View all <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {filteredEnrolled.length > 0 ? (
            <div className="ae-p2-course-grid">
              {filteredEnrolled.map(course => (
                <article key={course.id} className="ae-p2-course-card">
                  <div className="ae-p2-card-content">
                    <Badge className="ae-p2-cat-tag">{course.category || course.level || 'Cyber Security'}</Badge>
                    <h3 className="ae-p2-course-title">{course.title}</h3>
                    <div className="student-course-progress">
                      <span>{course.progress}% complete</span>
                      <progress value={course.progress} max="100" aria-label={`${course.title}: ${course.progress}% complete`} />
                    </div>
                    <Link
                      to={course.nextLessonId ? `/lesson/${course.nextLessonId}` : `/course/${course.id}`}
                      className="ae-dashboard-course-link"
                    >
                      {course.progress >= 100 ? 'Review course' : course.learningStatus === 'Not Started' ? 'Start course' : 'Continue lesson'} <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : enrolledCourses.length > 0 ? (
            <Empty
              icon={Layers}
              title="No courses in this filter yet"
              text="Switch back to All to view all of your enrolled Cyber Security courses."
              action={
                <button type="button" className="outline-btn small-btn" onClick={() => setCourseFilter('all')}>
                  Show All ({enrolledCourses.length})
                </button>
              }
            />
          ) : (
            <Empty
              icon={BookMarked}
              title="No enrolled courses yet"
              text="Visit the Course Library to enroll in our BS-level Cyber Security courses."
              link="/courses"
              linkText="Browse Course Library"
            />
          )}
        </section>

        <aside className="ae-p2-rail" aria-label="Upcoming deadlines and recent announcements">
          <section className="ae-p2-rail-card" aria-labelledby="upcoming-deadlines-heading">
            <div className="ae-p2-rail-head">
              <h2 id="upcoming-deadlines-heading">Upcoming deadlines &amp; tasks</h2>
              <Link to="/calendar" className="ae-view-all-link">
                Calendar <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
            {upcomingList.length > 0 ? (
              <ul className="ae-p2-deadline-list">
                {upcomingList.map(item => (
                  <li key={item.key}>
                    <Link to={item.to} className="ae-p2-deadline-item">
                      <div className="ae-p2-deadline-copy">
                        <b className="ae-p2-deadline-title">{item.title}</b>
                        <small className="ae-p2-deadline-sub">{item.tag} · {item.dueText}</small>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="ae-rail-empty">
                <CheckCircle2 size={16} aria-hidden="true" />
                <div>
                  <b>All caught up</b>
                  <small>Upcoming labs, quizzes, and deadlines will appear here.</small>
                </div>
              </div>
            )}
          </section>

          <section className="ae-p2-rail-card" aria-labelledby="recent-announcements-heading">
            <div className="ae-p2-rail-head">
              <h2 id="recent-announcements-heading">Recent announcements</h2>
              <Link to="/quizzes" className="ae-view-all-link">
                View all <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
            {announcementError ? <p role="alert">Announcements could not be loaded. <button type="button" className="admin-text-action" onClick={load}>Try again</button></p> : announcements.length > 0 ? (
              <ul className="ae-p2-ann-list">
                {announcements.map(ann => (
                  <li key={ann.id}>
                    <Link to={ann.link || '/quizzes'} className="ae-p2-ann-item">
                      <div className="ae-p2-ann-copy">
                        <b className="ae-p2-ann-title">{ann.title}</b>
                        {ann.message && <span className="ae-p2-ann-msg">{ann.message}</span>}
                        <small className="ae-p2-ann-time">{formatRelativeTime(ann.createdAt)}</small>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="ae-rail-empty">
                <Bell size={16} aria-hidden="true" />
                <div>
                  <b>No announcements yet</b>
                  <small>Published quiz notices, deadline updates, and grading alerts will appear here.</small>
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>
      <div className="student-dashboard-extras">
        <section className="student-card" aria-labelledby="student-week-title">
          <h2 id="student-week-title">Weekly learning</h2>
          <p>Lessons completed in the last seven days (UTC).</p>
          {insights.weekly.every(day => day.completed === 0) && <p>No lessons completed this week yet.</p>}
          <div className="student-week-chart" role="img" aria-label={`Daily lessons completed: ${insights.weekly.map(day => `${day.date}: ${day.completed}`).join(', ')}`}>
            {insights.weekly.map(day => {
              const max = Math.max(1, ...insights.weekly.map(item => item.completed))
              const label = new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' })
              return <div className="student-week-day" key={day.date}>
                <span>{day.completed}</span><div className="student-week-bar-area"><span className="student-week-bar" style={{ height: `${day.completed / max * 100}%` }} /></div><span>{label}</span>
              </div>
            })}
          </div>
          <details><summary>View weekly data</summary><table className="student-week-table"><caption>Lessons completed by UTC date</caption><thead><tr><th scope="col">Date</th><th scope="col">Lessons</th></tr></thead><tbody>{insights.weekly.map(day => <tr key={day.date}><th scope="row">{day.date}</th><td>{day.completed}</td></tr>)}</tbody></table></details>
        </section>
        <section className="student-card" aria-labelledby="student-achievements-title">
          <h2 id="student-achievements-title">Recent achievements</h2>
          {insights.achievements.length ? <ul className="student-achievements">{insights.achievements.map(item => <li key={item.id}>
            <Link to={item.link}>{item.title}</Link><small>{item.detail} · {formatActivityDate(item.timestamp)} (UTC)</small>
          </li>)}</ul> : <p>No achievements yet. Complete a lesson to get started.</p>}
        </section>
      </div>
    </div>
  )
}

const CATEGORY_LABELS = {
  'Network & Infrastructure': 'Network',
  'Software Security': 'Software',
  'Web & API Security': 'Web & API',
  'Forensics & SOC': 'Forensics'
}

function CatalogCourseCard({ course, onEnroll, enrollingId }) {
  const navigate = useNavigate()
  const isEnrolling = enrollingId === course.id
  const isEnrolled = Boolean(course.enrolled)
  const hasProgress = course.progress != null && Number.isFinite(Number(course.progress))
  const pct = hasProgress ? Math.min(100, Math.max(0, Number(course.progress))) : 0
  const moduleCount = course.lessonCount === 0 ? 0 : course.moduleCount

  return (
    <article className="ae-library-card ae-catalog-card">
      <div className="ae-library-card-body">
        <div className="ae-library-meta-top">
          <span className="ae-library-category">{course.category || 'Cyber Security'}</span>
          {course.level && <span className="ae-catalog-level-pill">{course.level}</span>}
        </div>

        <h3>
          <Link to={`/course/${course.id}`}>{course.title}</Link>
        </h3>

        <p className="ae-catalog-course-meta">
          {moduleCount} {moduleCount === 1 ? 'module' : 'modules'} · {course.lessonCount} {course.lessonCount === 1 ? 'lesson' : 'lessons'}
        </p>

        <div className="ae-catalog-prog-row">
          <div
            className="ae-catalog-prog-track"
            role="progressbar"
            aria-valuenow={hasProgress ? pct : undefined}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${course.title} progress`}
          >
            <span style={{ width: `${pct}%` }} />
          </div>
          <span className="ae-catalog-prog-pct">{hasProgress ? `${pct}%` : 'In progress'}</span>
        </div>

        <div className="ae-library-actions">
          {isEnrolled ? (
            <button
              type="button"
              className="primary-btn small-btn ae-library-pri-btn"
              onClick={() =>
                navigate(
                  course.nextLessonId ? `/lesson/${course.nextLessonId}` : '/my-courses'
                )
              }
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              className="primary-btn small-btn ae-library-pri-btn"
              disabled={isEnrolling}
              onClick={() => onEnroll(course.id)}
            >
              {isEnrolling ? 'Enrolling…' : 'Enroll'}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

function Courses({ notify }) {
  const [courses, setCourses] = useState([])
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('q') || '')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [enrollingId, setEnrollingId] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const qParam = searchParams.get('q') || ''
    setSearch(qParam)
  }, [searchParams])

  const load = () => {
    setLoading(true)
    api.get('/courses')
      .then(r => { setCourses(Array.isArray(r.data) ? r.data : []); setError('') })
      .catch(() => setError('The course library could not be loaded. Check your connection and try again.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleEnroll = async courseId => {
    setEnrollingId(courseId)
    try {
      const { data } = await api.post(`/courses/${courseId}/enroll`)
      if (data?.alreadyEnrolled) {
        notify('You are already enrolled in this course.')
      } else {
        notify('Enrolled successfully! This course is now available in My Courses.')
      }
      load()
    } catch (e) {
      notify(e.response?.data?.error || 'Could not enroll in course')
    } finally {
      setEnrollingId(null)
    }
  }

  const resetAllFilters = () => {
    setSearch('')
    setCategoryFilter('All')
    if (searchParams.get('q')) setSearchParams({})
  }

  const categories = ['All', ...new Set(courses.map(c => c.category).filter(Boolean))]
  const hasActiveFilters = Boolean(search) || categoryFilter !== 'All'

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    const matched = courses.filter(c => {
      const objText = Array.isArray(c.objectives) ? c.objectives.join(' ') : ''
      const matchesSearch =
        !term ||
        `${c.title} ${c.description} ${c.category || ''} ${objText}`.toLowerCase().includes(term)
      const matchesCategory = categoryFilter === 'All' || c.category === categoryFilter
      return matchesSearch && matchesCategory
    })
    return matched
  }, [courses, search, categoryFilter])

  if (error) {
    return (
      <div className="ae-catalog-page">
        <p className="ae-catalog-subtitle">Explore Cyber Security courses and discover new learning.</p>
        <PageError message={error} onRetry={load} />
      </div>
    )
  }

  return (
    <div className="ae-catalog-page">
      <p className="ae-catalog-subtitle">Explore Cyber Security courses and discover new learning.</p>

      <div className="ae-catalog-filter-bar">
        <div className="ae-catalog-cat-pills" role="group" aria-label="Filter by category">
          {categories.map(c => (
            <button
              key={c}
              type="button"
              aria-pressed={categoryFilter === c}
              className={`ae-catalog-cat-pill ${categoryFilter === c ? 'active' : ''}`}
              onClick={() => setCategoryFilter(c)}
            >
              {CATEGORY_LABELS[c] || c}
            </button>
          ))}
        </div>

      </div>

      {loading ? (
        <PageSkeleton variant="grid" />
      ) : (
        <>
          <div className="course-grid ae-library-grid">
            {filtered.map(c => (
              <CatalogCourseCard
                key={c.id}
                course={c}
                onEnroll={handleEnroll}
                enrollingId={enrollingId}
              />
            ))}
          </div>
          {!filtered.length && (
            <Empty
              icon={Search}
              title="No matching courses found"
              text="No courses match your current search or filter criteria. Reset filters to view all available Cyber Security courses."
              action={
                hasActiveFilters ? (
                  <button type="button" className="outline-btn small-btn" onClick={resetAllFilters}>
                    <RotateCcw size={14} /> Reset all filters
                  </button>
                ) : null
              }
            />
          )}
        </>
      )}
    </div>
  )
}

function MyCourses() {
  const [payload, setPayload] = useState(null)
  const [error, setError] = useState('')

  const buildPayloadFromCourses = list => {
    const enrolledCourses = (Array.isArray(list) ? list : [])
      .filter(c => Boolean(c.enrolled))
      .sort((a, b) => {
        const aTime = String(a.lastActivityAt || a.enrolledAt || '')
        const bTime = String(b.lastActivityAt || b.enrolledAt || '')
        return bTime.localeCompare(aTime)
      })

    const totalEnrolled = enrolledCourses.length
    const completed = enrolledCourses.filter(c => (c.learningStatus || (c.progress >= 100 ? 'Completed' : '')) === 'Completed').length
    const inProgress = enrolledCourses.filter(c => {
      const st = c.learningStatus || (c.progress >= 100 ? 'Completed' : c.progress > 0 ? 'In Progress' : 'Not Started')
      return st === 'In Progress'
    }).length
    const notStarted = enrolledCourses.filter(c => {
      const st = c.learningStatus || (c.progress >= 100 ? 'Completed' : c.progress > 0 ? 'In Progress' : 'Not Started')
      return st === 'Not Started'
    }).length
    const totalLessons = enrolledCourses.reduce((sum, c) => sum + (Number(c.total) || 0), 0)
    const completedLessons = enrolledCourses.reduce((sum, c) => sum + (Number(c.completed) || 0), 0)
    const overallProgress = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0

    const continueCourse =
      enrolledCourses.find(c => c.learningStatus === 'In Progress' || (c.progress > 0 && c.progress < 100)) ||
      enrolledCourses.find(c => c.learningStatus === 'Not Started' || (c.progress || 0) === 0) ||
      enrolledCourses[0] ||
      null

    return {
      summary: {
        totalEnrolled,
        inProgress,
        notStarted,
        completed,
        completedLessons,
        totalLessons,
        overallProgress
      },
      continueCourse,
      courses: enrolledCourses
    }
  }

  const load = async () => {
    setError('')
    setPayload(null)
    const token = localStorage.getItem('ae_token')
    if (!token) {
      setError('Your session has expired. Please sign in again.')
      return
    }
    const headers = { Authorization: `Bearer ${token}` }

    try {
      const res = await api.get('/my-courses', { headers })
      if (res?.data && Array.isArray(res.data.courses)) {
        setPayload(res.data)
        setError('')
        return
      }
      throw new Error('Unexpected response format')
    } catch (err) {
      if (err?.response?.status === 401) {
        setError(err.response?.data?.error || 'Your session has expired. Please sign in again.')
        return
      }
      try {
        const fallbackRes = await api.get('/courses', { headers })
        if (Array.isArray(fallbackRes?.data)) {
          setPayload(buildPayloadFromCourses(fallbackRes.data))
          setError('')
          return
        }
      } catch (fallbackErr) {
        setError(
          fallbackErr?.response?.data?.error ||
            err?.response?.data?.error ||
            'Your enrolled courses could not be loaded. Check your connection and try again.'
        )
        return
      }
      setError(err?.response?.data?.error || 'Your enrolled courses could not be loaded. Check your connection and try again.')
    }
  }

  useEffect(() => { load() }, [])

  if (error) {
    return (
      <div className="ae-mycourses-page">
        <PageHeading
          eyebrow="PERSONAL LEARNING WORKSPACE"
          title="My Courses"
          description="Manage your enrolled courses and continue your learning journey."
        />
        <PageError message={error} onRetry={load} />
      </div>
    )
  }

  if (payload === null) return <PageSkeleton variant="dashboard" />

  return <MyCoursesView courses={Array.isArray(payload.courses) ? payload.courses : []} />
}

function CourseDetail({ notify }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [course, setCourse] = useState(null)
  const [assignmentForms, setAssignmentForms] = useState({})
  const [savingAssignment, setSavingAssignment] = useState(null)
  const [enrolling, setEnrolling] = useState(false)
  const [collapsedModules, setCollapsedModules] = useState({})

  const loadCourse = () => {
    api.get(`/courses/${id}`)
      .then(r => {
        setCourse(r.data)
        const initialForms = {}
        ;(r.data.assignments || []).forEach(a => {
          initialForms[a.id] = {
            status: a.submissionStatus || 'Not Started',
            responseText: a.responseText || a.submissionNotes || ''
          }
        })
        setAssignmentForms(initialForms)
      })
      .catch(() => setCourse(false))
  }

  useEffect(() => {
    setCollapsedModules({})
    loadCourse()
  }, [id])

  useEffect(() => {
    if (course?.title) {
      document.title = `${course.title} · AccessEase`
    }
  }, [course?.title])

  if (course === null) return <PageSkeleton variant="detail" />
  if (!course) {
    return (
      <Empty
        title="Course unavailable"
        text="This course could not be found or is not currently published."
        link="/courses"
        linkText="Back to Course Library"
      />
    )
  }

  const enroll = async () => {
    setEnrolling(true)
    try {
      await api.post(`/courses/${id}/enroll`)
      loadCourse()
      notify('You are now enrolled in this course!')
    } catch (e) {
      notify(e.response?.data?.error || 'Could not enroll')
    } finally {
      setEnrolling(false)
    }
  }

  const saveAssignment = async assignmentId => {
    const formState = assignmentForms[assignmentId] || { status: 'In Progress', responseText: '' }
    setSavingAssignment(assignmentId)
    try {
      await api.post(`/assignments/${assignmentId}/submit`, {
        status: formState.status,
        responseText: formState.responseText
      })
      notify(`Assignment status saved as "${formState.status}"`)
      loadCourse()
    } catch (e) {
      notify(e.response?.data?.error || 'Could not save assignment progress')
    } finally {
      setSavingAssignment(null)
    }
  }

  const modulesMap = new Map()
  ;(course.lessons || []).forEach(lesson => {
    const modNum = lesson.module_number || 1
    if (!modulesMap.has(modNum)) {
      modulesMap.set(modNum, {
        number: modNum,
        title: lesson.module_title || `Module ${modNum}`,
        lessons: []
      })
    }
    modulesMap.get(modNum).lessons.push(lesson)
  })
  const modules = Array.from(modulesMap.values()).sort((a, b) => a.number - b.number)

  const allCollapsed = modules.length > 0 && modules.every(m => collapsedModules[m.number])
  const toggleModule = modNum =>
    setCollapsedModules(prev => ({ ...prev, [modNum]: !prev[modNum] }))
  const toggleAllModules = () => {
    if (allCollapsed) {
      setCollapsedModules({})
    } else {
      const next = {}
      modules.forEach(m => { next[m.number] = true })
      setCollapsedModules(next)
    }
  }

  const nextIncompleteLesson = (course.lessons || []).find(l => !l.completed) || (course.lessons || [])[0]
  const courseRefs = course.resources?.length ? course.resources : course.references || []
  const progressPct = Math.round((course.completed / Math.max(course.lessons.length, 1)) * 100)

  return (
    <div className="ae-course-detail">
      <Link to="/courses" className="back-link">← Back to Course Library</Link>

      <div className="detail-hero ae-detail-hero">
        <div className="ae-detail-hero-main">
          <span className="eyebrow light">{course.category} · {course.level}</span>
          <h1>{course.title}</h1>
          <p>{course.description}</p>
          <div className="detail-facts ae-detail-facts">
            <span><Layers size={16} /> {modules.length} Structured Modules</span>
            <span><BookOpen size={16} /> {course.lessons.length} Detailed Lessons</span>
            <span><Clock3 size={16} /> {course.duration}</span>
            <span><FileCheck2 size={16} /> {(course.assignments || []).length} Practical Lab {(course.assignments || []).length === 1 ? 'Assignment' : 'Assignments'}</span>
          </div>
          {course.enrolled && (
            <div className="ae-hero-progress-bar" aria-label={`Course progress ${progressPct}%`}>
              <span style={{ width: `${progressPct}%` }} />
            </div>
          )}
          <div className="ae-detail-cta-row">
            {!course.enrolled ? (
              <button type="button" className="ae-hero-cta" disabled={enrolling} onClick={enroll}>
                {enrolling ? 'Enrolling…' : <>Enroll in Course <ArrowRight size={16} /></>}
              </button>
            ) : nextIncompleteLesson ? (
              <button
                type="button"
                className="ae-hero-cta"
                onClick={() => navigate(`/lesson/${nextIncompleteLesson.id}`)}
              >
                {progressPct >= 100 ? 'Review Course' : course.completed > 0 ? 'Continue Learning' : 'Start First Lesson'} <ArrowRight size={16} />
              </button>
            ) : null}
            {course.enrolled && (
              <span className="ae-hero-progress-pill">
                {course.completed} of {course.lessons.length} lessons completed ({progressPct}%)
              </span>
            )}
          </div>
        </div>
        <div className="ae-detail-hero-art">
          <CourseIllustration type={course.thumbnail} />
        </div>
      </div>

      <nav className="ae-section-jumpbar" aria-label="Course sections">
        {course.objectives?.length > 0 && (
          <a href="#course-objectives-heading" className="ae-jump-link">
            Learning Objectives ({course.objectives.length})
          </a>
        )}
        <a href="#curriculum-heading" className="ae-jump-link">
          Curriculum ({modules.length} Modules)
        </a>
        {course.assignments?.length > 0 && (
          <a href="#assignments-heading" className="ae-jump-link">
            Practical Labs ({course.assignments.length})
          </a>
        )}
        {courseRefs.length > 0 && (
          <a href="#references-heading" className="ae-jump-link">
            Resources &amp; References ({courseRefs.length})
          </a>
        )}
      </nav>

      {course.objectives && course.objectives.length > 0 && (
        <section className="panel ae-objectives-panel" aria-labelledby="course-objectives-heading">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">COURSE OUTCOMES</span>
              <h2 id="course-objectives-heading">Learning Objectives</h2>
            </div>
          </div>
          <ul className="ae-objectives-grid">
            {course.objectives.map((obj, idx) => (
              <li key={idx}>
                <CheckCircle2 size={18} className="ae-obj-check" />
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="ae-curriculum-section" aria-labelledby="curriculum-heading">
        <div className="section-heading">
          <div>
            <h2 id="curriculum-heading">Structured Course Curriculum ({modules.length} Modules)</h2>
            <p className="muted">Work through each module sequentially. Every lesson includes BS-level concepts, real-world scenarios, and video resources.</p>
          </div>
          <div className="ae-curriculum-head-actions">
            <span className="count-pill">{course.completed}/{course.lessons.length} completed</span>
            {modules.length > 1 && (
              <button type="button" className="outline-btn small-btn" onClick={toggleAllModules}>
                {allCollapsed ? 'Expand All' : 'Collapse All'}
              </button>
            )}
          </div>
        </div>

        <div className="ae-modules-stack">
          {modules.map(mod => {
            const doneCount = mod.lessons.filter(l => l.completed).length
            const modPct = mod.lessons.length ? Math.round((doneCount / mod.lessons.length) * 100) : 0
            const isCollapsed = !!collapsedModules[mod.number]
            return (
              <div key={mod.number} className="ae-module-card">
                <button
                  type="button"
                  className="ae-module-header ae-module-toggle"
                  aria-expanded={!isCollapsed}
                  onClick={() => toggleModule(mod.number)}
                >
                  <div className="ae-module-header-left">
                    <span className="ae-module-badge">MODULE {mod.number}</span>
                    <h3>{mod.title}</h3>
                  </div>
                  <div className="ae-module-header-right">
                    <div className="ae-module-mini-progress" aria-hidden="true">
                      <span style={{ width: `${modPct}%` }} />
                    </div>
                    <span className="count-pill">{doneCount}/{mod.lessons.length} completed</span>
                    <span className="ae-module-chevron" aria-hidden="true">
                      {isCollapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
                    </span>
                  </div>
                </button>
                {!isCollapsed && (
                  <div className="lesson-list ae-module-lessons">
                    {mod.lessons.map((l, idx) => {
                      const isUpNext = course.enrolled && !l.completed && nextIncompleteLesson?.id === l.id
                      return (
                        <div className={`lesson-row ae-lesson-row ${isUpNext ? 'ae-lesson-up-next' : ''}`} key={l.id}>
                          <div className={`lesson-number ${l.completed ? 'done' : isUpNext ? 'next' : ''}`}>
                            {l.completed ? <Check size={16} /> : `${mod.number}.${idx + 1}`}
                          </div>
                          <div className="lesson-info">
                            <div className="ae-lesson-title-line">
                              <b>{l.title}</b>
                              {isUpNext && <span className="ae-up-next-pill">Up Next</span>}
                            </div>
                            <div className="ae-lesson-row-meta">
                              <small><Clock3 size={12} /> {l.duration || '25 min'}</small>
                              {l.video_url && (
                                <small className="ae-video-tag"><Video size={12} /> Video Resource Included</small>
                              )}
                              <small>{l.completed ? 'Completed' : 'BS Cyber Security Lesson'}</small>
                            </div>
                          </div>
                          {course.enrolled ? (
                            <Link
                              className={isUpNext ? 'primary-btn small-btn' : 'outline-btn small-btn'}
                              to={`/lesson/${l.id}`}
                            >
                              {l.completed ? 'Review Lesson' : isUpNext ? 'Resume Lesson' : 'Open Lesson'} <ArrowRight size={15} />
                            </Link>
                          ) : (
                            <button type="button" className="outline-btn small-btn" disabled={enrolling} onClick={enroll}>
                              Enroll to Open
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {course.assignments && course.assignments.length > 0 && (
        <section className="ae-assignments-section" aria-labelledby="assignments-heading">
          <div className="section-heading">
            <div>
              <h2 id="assignments-heading">Practical Assignments &amp; Security Labs</h2>
              <p className="muted">Hands-on defensive security exercises designed for safe, legal, academic skill building.</p>
            </div>
          </div>

          {course.assignments.map(a => {
            const formState = assignmentForms[a.id] || {
              status: a.submissionStatus || 'Not Started',
              responseText: a.responseText || ''
            }
            const hasUnsaved =
              formState.status !== (a.submissionStatus || 'Not Started') ||
              formState.responseText !== (a.responseText || a.submissionNotes || '')
            const deliverablesList = Array.isArray(a.deliverables)
              ? a.deliverables
              : String(a.deliverables || '').split('\n').filter(Boolean)

            return (
              <div key={a.id} className="panel ae-assignment-card">
                <div className="ae-assignment-head">
                  <div>
                    <span className="eyebrow">PRACTICAL LAB ACTIVITY</span>
                    <h3>{a.title}</h3>
                    <div className="ae-assignment-meta">
                      <span>Course: <b>{course.title}</b></span>
                      <span>Level: <b>{course.level || 'Intermediate'}</b></span>
                      {a.updatedAt && <span>Last saved: <b>{formatRelativeTime(a.updatedAt)}</b></span>}
                    </div>
                  </div>
                  <StatusBadge status={formState.status} />
                </div>

                <div className="ae-assignment-block">
                  <h4>Problem Statement</h4>
                  <p>{a.problem || a.problem_statement}</p>
                </div>

                <div className="ae-assignment-columns">
                  <div className="ae-assignment-block">
                    <h4>Assignment Objectives</h4>
                    <ul>
                      {(a.objectives || []).map((o, i) => <li key={i}>{o}</li>)}
                    </ul>
                  </div>
                  <div className="ae-assignment-block">
                    <h4>Expected Deliverables</h4>
                    <ul>
                      {deliverablesList.map((d, i) => <li key={i}>{d}</li>)}
                    </ul>
                  </div>
                </div>

                <div className="ae-assignment-block">
                  <h4>Step-by-Step Instructions</h4>
                  <ol className="ae-instructions-list">
                    {(a.instructions || []).map((inst, i) => <li key={i}>{inst}</li>)}
                  </ol>
                </div>

                {course.enrolled ? (
                  <div className="ae-assignment-submission">
                    <div className="ae-submission-head">
                      <h4>Your Practical Lab Workspace &amp; Status</h4>
                      {hasUnsaved && <span className="ae-unsaved-note">Unsaved changes</span>}
                    </div>
                    <div className="ae-submission-controls">
                      <label>
                        Assignment Status
                        <select
                          value={formState.status}
                          onChange={e =>
                            setAssignmentForms({
                              ...assignmentForms,
                              [a.id]: { ...formState, status: e.target.value }
                            })
                          }
                        >
                          <option value="Not Started">Not Started</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </label>
                      <label className="wide">
                        Deliverable Summary / Lab Notes
                        <textarea
                          rows="4"
                          placeholder="Document your architectural findings, remediation controls, or lab observations here…"
                          value={formState.responseText}
                          onChange={e =>
                            setAssignmentForms({
                              ...assignmentForms,
                              [a.id]: { ...formState, responseText: e.target.value }
                            })
                          }
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      className="primary-btn"
                      disabled={savingAssignment === a.id}
                      onClick={() => saveAssignment(a.id)}
                    >
                      <Check size={16} /> {savingAssignment === a.id ? 'Saving…' : 'Save Assignment Progress'}
                    </button>
                  </div>
                ) : (
                  <div className="ae-enroll-prompt">
                    <p>Enroll in this course to track and save your practical assignment progress.</p>
                    <button type="button" className="primary-btn" disabled={enrolling} onClick={enroll}>
                      {enrolling ? 'Enrolling…' : 'Enroll to Start Lab'}
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </section>
      )}

      {courseRefs.length > 0 && (
        <section className="panel ae-references-panel" aria-labelledby="references-heading">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">ACADEMIC &amp; INDUSTRY STANDARDS</span>
              <h2 id="references-heading">Learning Resources &amp; References</h2>
            </div>
          </div>
          <ul className="ae-references-list">
            {courseRefs.map((ref, idx) => (
              <li key={idx}>
                <BookOpen size={16} />
                <span>{ref}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function renderFormattedText(text) {
  if (!text) return null
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>
  })
}

function stripMarkdownForSpeech(text) {
  return String(text || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[#*_]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function parseLessonBlocksAndSegments(content) {
  const lines = (content || '').split('\n')
  const rawBlocks = []
  let currentList = null

  const flushList = () => {
    if (currentList) {
      rawBlocks.push(currentList)
      currentList = null
    }
  }

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim()
    if (!line) {
      flushList()
      return
    }
    if (line.startsWith('## ')) {
      flushList()
      rawBlocks.push({ type: 'h2', text: line.slice(3).trim(), key: `h2-${idx}` })
    } else if (line.startsWith('- ')) {
      if (!currentList || currentList.type !== 'ul') {
        flushList()
        currentList = { type: 'ul', items: [], key: `ul-${idx}` }
      }
      currentList.items.push(line.slice(2).trim())
    } else if (/^\d+\.\s+/.test(line)) {
      if (!currentList || currentList.type !== 'ol') {
        flushList()
        currentList = { type: 'ol', items: [], key: `ol-${idx}` }
      }
      currentList.items.push(line.replace(/^\d+\.\s+/, '').trim())
    } else {
      flushList()
      rawBlocks.push({ type: 'p', text: line, key: `p-${idx}` })
    }
  })
  flushList()

  const blocks = []
  const segments = []
  let currentSection = 'Lesson Introduction'
  let pendingHeadingBlock = null

  rawBlocks.forEach(b => {
    if (b.type === 'h2') {
      currentSection = b.text
      pendingHeadingBlock = { ...b, segmentIndex: segments.length }
      blocks.push(pendingHeadingBlock)
      return
    }

    const segIdx = segments.length
    if (pendingHeadingBlock) {
      pendingHeadingBlock.segmentIndex = segIdx
    }

    let bodySpeech = ''
    if (b.type === 'p') {
      bodySpeech = stripMarkdownForSpeech(b.text)
    } else if (b.type === 'ul' || b.type === 'ol') {
      bodySpeech = b.items
        .map((item, i) => `${b.type === 'ol' ? `${i + 1}. ` : ''}${stripMarkdownForSpeech(item)}`)
        .join('. ')
    }

    const spokenText = pendingHeadingBlock
      ? `${stripMarkdownForSpeech(currentSection)}. ${bodySpeech}`
      : bodySpeech

    const preview = bodySpeech.length > 120 ? `${bodySpeech.slice(0, 120)}…` : bodySpeech

    segments.push({
      index: segIdx,
      section: currentSection,
      spokenText,
      preview
    })

    blocks.push({ ...b, segmentIndex: segIdx, section: currentSection })
    pendingHeadingBlock = null
  })

  return { blocks, segments }
}

function StructuredLessonContent({ blocks, activeSegmentIndex }) {
  return (
    <div className="lesson-content ae-structured-lesson">
      {blocks.map(block => {
        const isActive = activeSegmentIndex !== null && block.segmentIndex === activeSegmentIndex
        const activeClass = isActive ? 'ae-reading-active' : ''
        if (block.type === 'h2') {
          return (
            <h2 key={block.key} className={activeClass}>
              {block.text}
            </h2>
          )
        }
        if (block.type === 'ul') {
          return (
            <ul key={block.key} className={`ae-lesson-ul ${activeClass}`.trim()}>
              {block.items.map((item, i) => (
                <li key={i}>{renderFormattedText(item)}</li>
              ))}
            </ul>
          )
        }
        if (block.type === 'ol') {
          return (
            <ol key={block.key} className={`ae-lesson-ol ${activeClass}`.trim()}>
              {block.items.map((item, i) => (
                <li key={i}>{renderFormattedText(item)}</li>
              ))}
            </ol>
          )
        }
        return (
          <p key={block.key} className={activeClass}>
            {renderFormattedText(block.text)}
          </p>
        )
      })}
    </div>
  )
}

function Lesson({ notify, speechPrefs }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [lesson, setLesson] = useState(null)

  // Accessible Text-to-Speech state
  const [ttsState, setTtsState] = useState('idle') // 'idle' | 'playing' | 'paused'
  const [currentParagraph, setCurrentParagraph] = useState(0)
  const [rate, setRate] = useState(String(speechPrefs.rate))
  const [voices, setVoices] = useState([])
  const [selectedVoiceURI, setSelectedVoiceURI] = useState(speechPrefs.voice || '')
  const [ttsAnnouncement, setTtsAnnouncement] = useState('')

  // Video resource state
  const [showEmbed, setShowEmbed] = useState(true)
  const [embedStatus, setEmbedStatus] = useState('checking') // 'checking' | 'verified' | 'unavailable'
  const [thumbAvailable, setThumbAvailable] = useState(false)

  const sessionIdRef = useRef(0)
  const pauseFallbackRef = useRef(false)
  const rateRef = useRef(String(speechPrefs.rate))
  const voiceURIRef = useRef(speechPrefs.voice || '')
  const voicesRef = useRef([])
  const segmentsRef = useRef([])
  const autoReadLessonRef = useRef(null)
  const previousAutoReadRef = useRef(speechPrefs.readingAloud)

  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'

  const parsedLesson = useMemo(
    () => parseLessonBlocksAndSegments(lesson?.content || ''),
    [lesson?.content]
  )
  const { blocks, segments } = parsedLesson

  useEffect(() => {
    segmentsRef.current = segments
  }, [segments])

  useEffect(() => {
    rateRef.current = rate
  }, [rate])

  useEffect(() => {
    voiceURIRef.current = selectedVoiceURI
  }, [selectedVoiceURI])

  // Load available browser voices
  useEffect(() => {
    if (!speechSupported) return
    const updateVoices = () => {
      const list = window.speechSynthesis.getVoices() || []
      setVoices(list)
      voicesRef.current = list
      if (list.length > 0 && !voiceURIRef.current) {
        const preferred =
          list.find(v => v.default && /^en/i.test(v.lang)) ||
          list.find(v => /^en/i.test(v.lang)) ||
          list[0]
        if (preferred) {
          setSelectedVoiceURI(preferred.voiceURI)
          voiceURIRef.current = preferred.voiceURI
        }
      }
    }
    updateVoices()
    window.speechSynthesis.addEventListener?.('voiceschanged', updateVoices)
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', updateVoices)
    }
  }, [speechSupported])

  const stopSpeechInternal = (resetPosition = true, customMessage = '') => {
    sessionIdRef.current += 1
    pauseFallbackRef.current = false
    if (speechSupported) {
      window.speechSynthesis.cancel()
    }
    setTtsState('idle')
    if (resetPosition) setCurrentParagraph(0)
    if (customMessage) setTtsAnnouncement(customMessage)
  }

  useEffect(() => {
    if (previousAutoReadRef.current && !speechPrefs.readingAloud) {
      autoReadLessonRef.current = null
      stopSpeechInternal(true, 'Automatic reading stopped.')
    }
    previousAutoReadRef.current = speechPrefs.readingAloud
  }, [speechPrefs.readingAloud])

  // Stop speech when navigating between lessons or unmounting
  useEffect(() => {
    stopSpeechInternal(true, '')
    setLesson(null)
    setShowEmbed(true)
    setEmbedStatus('checking')
    setThumbAvailable(false)
    api.get(`/lessons/${id}`)
      .then(r => setLesson(r.data))
      .catch(() => setLesson(false))
    return () => {
      sessionIdRef.current += 1
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [id])

  // Verify actual YouTube embed & host availability for the current lesson video
  useEffect(() => {
    if (!lesson?.video_url) {
      setEmbedStatus('unavailable')
      setThumbAvailable(false)
      return
    }
    const vid = getYoutubeVideoId(lesson.video_url)
    if (!vid) {
      setEmbedStatus('unavailable')
      setThumbAvailable(false)
      return
    }

    let cancelled = false
    setEmbedStatus('checking')
    setThumbAvailable(false)

    let oembedDone = false
    let oembedOk = true
    let thumbDone = false
    let thumbOk = false
    let hostDone = false
    let hostOk = false

    const evaluate = () => {
      if (cancelled) return
      if (!oembedOk) {
        setEmbedStatus('unavailable')
        return
      }
      if (thumbDone && !thumbOk) {
        setEmbedStatus('unavailable')
        return
      }
      if (hostDone && !hostOk) {
        setEmbedStatus('unavailable')
        return
      }
      if (oembedDone && thumbDone && hostDone) {
        setEmbedStatus(oembedOk && thumbOk && hostOk ? 'verified' : 'unavailable')
      }
    }

    // 1. Check oEmbed permission via noembed.com
    fetch(`https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${vid}`)}`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (cancelled) return
        if (data && (data.error || !data.html)) {
          oembedOk = false
        }
        oembedDone = true
        evaluate()
      })
      .catch(() => {
        if (cancelled) return
        oembedDone = true
        evaluate()
      })

    // 2. Check high-resolution video thumbnail (>120px width confirms video is public & not deleted)
    const thumbImg = new Image()
    thumbImg.onload = () => {
      if (cancelled) return
      thumbOk = thumbImg.naturalWidth > 120
      setThumbAvailable(thumbOk)
      thumbDone = true
      evaluate()
    }
    thumbImg.onerror = () => {
      if (cancelled) return
      thumbOk = false
      setThumbAvailable(false)
      thumbDone = true
      evaluate()
    }
    thumbImg.src = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`

    // 3. Check that the privacy-enhanced embed host is reachable.
    const ytHostImg = new Image()
    const hostTimer = setTimeout(() => {
      if (cancelled || hostDone) return
      hostOk = false
      hostDone = true
      evaluate()
    }, 3500)

    ytHostImg.onload = () => {
      clearTimeout(hostTimer)
      if (cancelled) return
      hostOk = true
      hostDone = true
      evaluate()
    }
    ytHostImg.onerror = () => {
      clearTimeout(hostTimer)
      if (cancelled) return
      hostOk = false
      hostDone = true
      evaluate()
    }
    ytHostImg.src = `https://www.youtube-nocookie.com/favicon.ico?v=${vid}`

    // 4. Listen for YouTube IFrame API postMessage errors (e.g. error codes 2, 5, 100, 101, 150)
    const onMessage = event => {
      if (event.origin !== 'https://www.youtube-nocookie.com') return
      try {
        const payload = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
        if (payload?.event === 'onError' || (payload?.event === 'infoDelivery' && payload?.info?.errorCode)) {
          if (!cancelled) setEmbedStatus('unavailable')
        }
      } catch {}
    }
    window.addEventListener('message', onMessage)

    return () => {
      cancelled = true
      clearTimeout(hostTimer)
      window.removeEventListener('message', onMessage)
    }
  }, [lesson?.video_url])

  const speakParagraphAt = (targetIndex, overrideRate, overrideVoiceURI) => {
    if (!speechSupported) {
      notify?.('Speech playback is not available in this browser')
      return
    }
    const list = segmentsRef.current
    if (!list.length) return

    const safeIndex = Math.min(Math.max(0, targetIndex), list.length - 1)
    const segment = list[safeIndex]
    const sid = ++sessionIdRef.current
    pauseFallbackRef.current = false

    window.speechSynthesis.cancel()

    const utterance = new SpeechSynthesisUtterance(segment.spokenText)
    const activeRate = Number(overrideRate ?? rateRef.current) || 1
    utterance.rate = activeRate
    utterance.pitch = speechPrefs.pitch
    utterance.volume = speechPrefs.volume

    const targetVoiceURI = overrideVoiceURI ?? voiceURIRef.current
    if (targetVoiceURI && voicesRef.current.length > 0) {
      const matchedVoice = voicesRef.current.find(v => v.voiceURI === targetVoiceURI)
      if (matchedVoice) {
        utterance.voice = matchedVoice
        utterance.lang = matchedVoice.lang
      }
    }

    utterance.onend = () => {
      if (sid !== sessionIdRef.current) return
      const nextIdx = safeIndex + 1
      if (nextIdx < segmentsRef.current.length) {
        speakParagraphAt(nextIdx)
      } else {
        setTtsState('idle')
        setCurrentParagraph(0)
        setTtsAnnouncement('Finished reading the entire lesson.')
      }
    }

    utterance.onerror = err => {
      if (sid !== sessionIdRef.current) return
      if (err?.error === 'canceled' || err?.error === 'interrupted') return
      setTtsState('idle')
      setTtsAnnouncement('Speech playback encountered an error in this browser.')
      notify?.('Audio playback could not be completed')
    }

    setCurrentParagraph(safeIndex)
    setTtsState('playing')
    setTtsAnnouncement(
      `Reading paragraph ${safeIndex + 1} of ${list.length}: ${segment.section}`
    )
    window.speechSynthesis.speak(utterance)
  }

  useEffect(() => {
    if (!speechPrefs.readingAloud || !lesson || String(lesson.id) !== id || !segments.length || autoReadLessonRef.current === id) return
    autoReadLessonRef.current = id
    if (speechSupported) speakParagraphAt(0)
    else notify?.('Speech playback is not available in this browser')
  }, [id, lesson, segments, speechPrefs.readingAloud, speechSupported])

  const handlePlay = () => {
    if (!speechSupported || !segments.length) return
    speakParagraphAt(currentParagraph)
  }

  const handlePause = () => {
    if (!speechSupported || ttsState !== 'playing') return
    window.speechSynthesis.pause()
    setTtsState('paused')
    const seg = segments[currentParagraph]
    setTtsAnnouncement(
      `Paused at paragraph ${currentParagraph + 1} of ${segments.length}${seg ? `: ${seg.section}` : ''}`
    )
    // Fallback for OS/browser voices that do not pause mid-utterance
    setTimeout(() => {
      if (
        typeof window !== 'undefined' &&
        window.speechSynthesis?.speaking &&
        !window.speechSynthesis?.paused
      ) {
        sessionIdRef.current += 1
        pauseFallbackRef.current = true
        window.speechSynthesis.cancel()
      }
    }, 75)
  }

  const handleResume = () => {
    if (!speechSupported || ttsState !== 'paused') return
    if (!pauseFallbackRef.current && window.speechSynthesis.paused && window.speechSynthesis.speaking) {
      window.speechSynthesis.resume()
      setTtsState('playing')
      const seg = segments[currentParagraph]
      setTtsAnnouncement(
        `Resumed reading paragraph ${currentParagraph + 1} of ${segments.length}${seg ? `: ${seg.section}` : ''}`
      )
    } else {
      speakParagraphAt(currentParagraph)
    }
  }

  const handleStop = () => {
    stopSpeechInternal(true, 'Stopped reading. Reset to paragraph 1.')
  }

  const handleRestart = () => {
    if (!speechSupported || !segments.length) return
    speakParagraphAt(0)
  }

  const handlePrevParagraph = () => {
    if (!segments.length) return
    const prevIdx = Math.max(0, currentParagraph - 1)
    if (ttsState === 'playing') {
      speakParagraphAt(prevIdx)
    } else {
      sessionIdRef.current += 1
      pauseFallbackRef.current = false
      if (speechSupported) window.speechSynthesis.cancel()
      setCurrentParagraph(prevIdx)
      const seg = segments[prevIdx]
      setTtsAnnouncement(
        `Selected paragraph ${prevIdx + 1} of ${segments.length}${seg ? `: ${seg.section}` : ''}`
      )
    }
  }

  const handleNextParagraph = () => {
    if (!segments.length) return
    const nextIdx = Math.min(segments.length - 1, currentParagraph + 1)
    if (ttsState === 'playing') {
      speakParagraphAt(nextIdx)
    } else {
      sessionIdRef.current += 1
      pauseFallbackRef.current = false
      if (speechSupported) window.speechSynthesis.cancel()
      setCurrentParagraph(nextIdx)
      const seg = segments[nextIdx]
      setTtsAnnouncement(
        `Selected paragraph ${nextIdx + 1} of ${segments.length}${seg ? `: ${seg.section}` : ''}`
      )
    }
  }

  const handleRateChange = e => {
    const newRate = e.target.value
    setRate(newRate)
    rateRef.current = newRate
    if (ttsState === 'playing') {
      speakParagraphAt(currentParagraph, newRate, selectedVoiceURI)
    }
  }

  const handleVoiceChange = e => {
    const newVoiceURI = e.target.value
    setSelectedVoiceURI(newVoiceURI)
    voiceURIRef.current = newVoiceURI
    if (ttsState === 'playing') {
      speakParagraphAt(currentParagraph, rate, newVoiceURI)
    }
  }

  useEffect(() => {
    if (lesson?.title) {
      document.title = `${lesson.title} · AccessEase`
    }
  }, [lesson?.title])

  const complete = async (advanceToNext = false) => {
    try {
      await api.post(`/lessons/${id}/complete`)
      setLesson(prev => ({
        ...prev,
        completed: true,
        courseLessons: (prev.courseLessons || []).map(cl =>
          cl.id === prev.id ? { ...cl, completed: true } : cl
        )
      }))
      notify('Lesson marked as completed!')
      if (advanceToNext && lesson?.nextLessonId) {
        navigate(`/lesson/${lesson.nextLessonId}`)
      }
    } catch (e) {
      notify(e.response?.data?.error || 'Could not update progress')
    }
  }

  if (lesson === null) return <PageSkeleton variant="lesson" />
  if (!lesson) {
    return (
      <Empty
        title="Lesson unavailable"
        text="Enroll in the course to access this lesson."
        link="/courses"
        linkText="Browse Courses"
      />
    )
  }

  const videoId = getYoutubeVideoId(lesson.video_url)
  const embedBase = getYoutubeEmbedUrl(lesson.video_url)
  const embedUrl = embedBase ? `${embedBase}?rel=0&modestbranding=1&enablejsapi=1` : null
  const videoWatchUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : null
  const thumbnailUrl = videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null
  const totalParagraphs = Math.max(segments.length, 1)
  const currentSegment = segments[currentParagraph] || null
  const readingProgressPct = Math.round(((currentParagraph + 1) / totalParagraphs) * 100)

  const courseLessons = lesson.courseLessons || []
  const currentLessonIdx = courseLessons.findIndex(cl => cl.id === lesson.id)
  const completedInCourse = courseLessons.filter(cl => cl.completed).length
  const courseProgressPct = courseLessons.length
    ? Math.round((completedInCourse / courseLessons.length) * 100)
    : 0

  const outlineGroups = []
  courseLessons.forEach((cl, idx) => {
    const modNum = cl.module_number || 1
    let group = outlineGroups.find(g => g.number === modNum)
    if (!group) {
      group = { number: modNum, title: cl.module_title || `Module ${modNum}`, items: [] }
      outlineGroups.push(group)
    }
    group.items.push({ ...cl, globalIndex: idx + 1 })
  })

  return (
    <div className="ae-lesson-page">
      <Link to={`/course/${lesson.courseId}`} className="back-link">
        ← Back to {lesson.courseTitle}
      </Link>

      <div className="lesson-layout ae-lesson-layout">
        <article className="lesson-article ae-lesson-article">
          <div className="ae-lesson-header">
            <span className="eyebrow">
              {lesson.courseTitle} · MODULE {lesson.module_number || 1}: {(lesson.module_title || 'CORE CONCEPTS').toUpperCase()}
            </span>
            <h1>{lesson.title}</h1>
            <div className="lesson-byline">
              {currentLessonIdx >= 0 && (
                <span><Layers size={14} /> Lesson {currentLessonIdx + 1} of {courseLessons.length}</span>
              )}
              <span><Clock3 size={14} /> {lesson.duration || '25 min'}</span>
              <span><GraduationCap size={14} /> BS Cyber Security Curriculum</span>
              {lesson.completed && <span className="ae-completed-inline"><Check size={14} /> Completed</span>}
            </div>
          </div>

          <div className="speech-panel ae-tts-player" role="region" aria-label="Lesson Text-to-Speech Reading Player">
            <div className="ae-tts-top-row">
              <div className="speech-intro">
                <div className="speech-icon"><AudioLines /></div>
                <div>
                  <b>Listen to this lesson (Text-to-Speech)</b>
                  <small>Read academic lesson sections aloud with full playback, paragraph, speed, and voice controls.</small>
                </div>
              </div>
              <div className="ae-tts-progress-pill" aria-label="Current reading paragraph">
                <span>Paragraph {currentParagraph + 1} of {totalParagraphs}</span>
                {currentSegment && (
                  <strong className="ae-tts-section-badge">{currentSegment.section}</strong>
                )}
              </div>
            </div>

            <div className="ae-tts-controls-grid">
              <div className="ae-tts-btn-cluster" role="group" aria-label="Playback and paragraph controls">
                <button
                  type="button"
                  className="ae-tts-btn ae-tts-primary"
                  onClick={handlePlay}
                  disabled={!speechSupported}
                  aria-label="Play lesson audio"
                  title="Play from current paragraph"
                >
                  <Play size={15} />
                  <span>Play</span>
                </button>
                <button
                  type="button"
                  className="ae-tts-btn"
                  onClick={handlePause}
                  disabled={!speechSupported || ttsState !== 'playing'}
                  aria-label="Pause speech"
                  title="Pause speech"
                >
                  <Pause size={15} />
                  <span>Pause</span>
                </button>
                <button
                  type="button"
                  className="ae-tts-btn"
                  onClick={handleResume}
                  disabled={!speechSupported || ttsState !== 'paused'}
                  aria-label="Resume speech"
                  title="Resume from paused position"
                >
                  <Volume2 size={15} />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  className="ae-tts-btn"
                  onClick={handleStop}
                  disabled={!speechSupported || (ttsState === 'idle' && currentParagraph === 0)}
                  aria-label="Stop speech"
                  title="Stop speech and reset session"
                >
                  <Square size={14} />
                  <span>Stop</span>
                </button>
                <button
                  type="button"
                  className="ae-tts-btn"
                  onClick={handleRestart}
                  disabled={!speechSupported}
                  aria-label="Restart reading from the beginning"
                  title="Restart from paragraph 1"
                >
                  <RotateCcw size={15} />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  className="ae-tts-btn"
                  onClick={handlePrevParagraph}
                  disabled={!speechSupported || currentParagraph <= 0}
                  aria-label="Previous paragraph"
                  title="Move to previous paragraph"
                >
                  <SkipBack size={15} />
                  <span>Previous Paragraph</span>
                </button>
                <button
                  type="button"
                  className="ae-tts-btn"
                  onClick={handleNextParagraph}
                  disabled={!speechSupported || currentParagraph >= totalParagraphs - 1}
                  aria-label="Next paragraph"
                  title="Move to next paragraph"
                >
                  <SkipForward size={15} />
                  <span>Next Paragraph</span>
                </button>
              </div>

              <div className="ae-tts-selects-cluster">
                <label className="rate-select ae-tts-select-label">
                  <span>Speed</span>
                  <select
                    aria-label="Speech Speed"
                    value={rate}
                    onChange={handleRateChange}
                    disabled={!speechSupported}
                  >
                    {!['0.8', '1', '1.2', '1.5'].includes(rate) && <option value={rate}>{rate}x</option>}
                    <option value="0.8">0.8x</option>
                    <option value="1">1.0x</option>
                    <option value="1.2">1.2x</option>
                    <option value="1.5">1.5x</option>
                  </select>
                </label>

                <label className="rate-select ae-tts-select-label ae-tts-voice-label">
                  <span>Voice</span>
                  <select
                    aria-label="Voice Selection"
                    value={selectedVoiceURI}
                    onChange={handleVoiceChange}
                    disabled={!speechSupported || voices.length === 0}
                  >
                    {voices.length === 0 ? (
                      <option value="">Default Browser Voice</option>
                    ) : (
                      voices.map(v => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))
                    )}
                  </select>
                </label>
              </div>
            </div>

            <div className="ae-tts-progress-wrap">
              <div className="ae-tts-progress-track" aria-hidden="true">
                <span style={{ width: `${ttsState === 'idle' && currentParagraph === 0 ? 0 : readingProgressPct}%` }} />
              </div>
              <div className="ae-tts-status-row">
                <small className="speech-status" aria-live="polite">
                  {!speechSupported
                    ? 'Speech playback is not available in this browser.'
                    : ttsAnnouncement ||
                      (ttsState === 'playing'
                        ? `Reading paragraph ${currentParagraph + 1} of ${totalParagraphs}: ${currentSegment?.section || ''}`
                        : ttsState === 'paused'
                        ? `Paused at paragraph ${currentParagraph + 1} of ${totalParagraphs}: ${currentSegment?.section || ''}`
                        : `Ready to read · Paragraph ${currentParagraph + 1} of ${totalParagraphs} (${currentSegment?.section || 'Introduction'})`)}
                </small>
                {currentSegment && ttsState !== 'idle' && (
                  <small className="ae-tts-snippet">“{currentSegment.preview}”</small>
                )}
              </div>
            </div>
          </div>

          <StructuredLessonContent
            blocks={blocks}
            activeSegmentIndex={ttsState !== 'idle' ? currentParagraph : null}
          />

          {lesson.video_url && !videoId && <p role="status">This lesson has an invalid video link. Please contact an administrator.</p>}
          {videoWatchUrl && (
            <section className="ae-video-resource-card" aria-labelledby="video-resource-heading">
              <div className="ae-video-card-head">
                <div className="ae-video-icon"><Video size={22} /></div>
                <div className="ae-video-meta">
                  <span className="eyebrow">VIDEO LEARNING RESOURCE</span>
                  <h3 id="video-resource-heading">{lesson.video_title || `Video Lecture: ${lesson.title}`}</h3>
                  <small>Source Channel: <b>{lesson.video_channel || 'Verified Educational Channel'}</b></small>
                </div>
                <div className="ae-video-actions">
                  <button
                    type="button"
                    className="outline-btn small-btn"
                    aria-expanded={showEmbed}
                    onClick={() => setShowEmbed(!showEmbed)}
                  >
                    {showEmbed ? 'Hide Embedded Player' : 'Preview Embedded Video'}
                  </button>
                  <a
                    href={videoWatchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="primary-btn small-btn"
                  >
                    Watch Learning Video <ExternalLink size={14} />
                  </a>
                </div>
                <p>Browser text-to-speech reads lesson text, not external video audio.</p>
              </div>

              {showEmbed && embedUrl && embedStatus === 'verified' && (
                <div className="ae-video-embed-container">
                  <div
                    className="ae-video-embed-wrap"
                    style={
                      thumbAvailable && thumbnailUrl
                        ? { backgroundImage: `url(${thumbnailUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                        : undefined
                    }
                  >
                    <iframe
                      src={embedUrl}
                      title={`Video: ${lesson.video_title || lesson.title}`}
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      onError={() => setEmbedStatus('unavailable')}
                    />
                  </div>
                  <div className="ae-video-embed-footer">
                    <span>
                      Verified Lecture · <b>{lesson.video_channel || 'YouTube Educational Channel'}</b>
                    </span>
                    <div className="ae-video-embed-footer-links">
                      <button
                        type="button"
                        className="ae-video-fallback-toggle"
                        onClick={() => setEmbedStatus('unavailable')}
                      >
                        Player blocked on your network? Show fallback card
                      </button>
                      <a
                        href={videoWatchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-link"
                      >
                        Open on YouTube <ExternalLink size={13} />
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {showEmbed && (!embedUrl || embedStatus !== 'verified') && (
                <div className="ae-video-fallback-card" role="region" aria-label="External video resource card">
                  {thumbAvailable && thumbnailUrl && (
                    <a
                      href={videoWatchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ae-video-fallback-thumb"
                      aria-label={`Watch ${lesson.video_title || lesson.title} on YouTube`}
                    >
                      <img src={thumbnailUrl} alt={lesson.video_title || lesson.title} />
                      <span className="ae-video-fallback-play-badge"><Play size={18} /></span>
                    </a>
                  )}
                  <div className="ae-video-fallback-body">
                    <span className="eyebrow">
                      {embedStatus === 'checking' ? 'VERIFYING EMBEDDED PLAYER…' : 'VERIFIED EXTERNAL VIDEO RESOURCE'}
                    </span>
                    <h4>{lesson.video_title || `Video Lecture: ${lesson.title}`}</h4>
                    <p>
                      Source Channel: <b>{lesson.video_channel || 'Verified Educational Channel'}</b>
                    </p>
                    <p className="ae-video-fallback-note">
                      {embedStatus === 'checking'
                        ? 'Checking embedded video availability for your connection. You can also open the lecture directly on YouTube at any time.'
                        : 'Embedded video playback is restricted or blocked on your current network connection. Use the direct link below to watch this verified cybersecurity lecture on YouTube.'}
                    </p>
                  </div>
                  <div className="ae-video-fallback-actions">
                    {embedUrl && embedStatus === 'unavailable' && (
                      <button
                        type="button"
                        className="outline-btn small-btn"
                        onClick={() => setEmbedStatus('verified')}
                      >
                        Try Embedded Player
                      </button>
                    )}
                    <a
                      href={videoWatchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="primary-btn small-btn"
                    >
                      Watch on YouTube <ExternalLink size={14} />
                    </a>
                  </div>
                </div>
              )}
            </section>
          )}

          <div className="complete-row ae-lesson-complete-row">
            <div>
              <b>{lesson.completed ? 'Lesson completed' : 'Finished studying this lesson?'}</b>
              <small>
                {lesson.completed
                  ? 'Your progress has been recorded in your learning dashboard.'
                  : 'Mark this lesson complete to update your course progress and activity feed.'}
              </small>
            </div>
            <div className="ae-complete-actions">
              <button
                type="button"
                className={lesson.completed ? 'outline-btn' : 'primary-btn'}
                disabled={lesson.completed}
                onClick={() => complete(false)}
              >
                {lesson.completed ? <><Check size={17} /> Completed</> : 'Mark as Complete'}
              </button>
              {!lesson.completed && lesson.nextLessonId && (
                <button
                  type="button"
                  className="outline-btn"
                  onClick={() => complete(true)}
                >
                  Complete &amp; Next <ArrowRight size={15} />
                </button>
              )}
            </div>
          </div>

          <nav className="ae-lesson-pager" aria-label="Lesson pagination">
            {lesson.prevLessonId ? (
              <button
                type="button"
                className="outline-btn"
                onClick={() => navigate(`/lesson/${lesson.prevLessonId}`)}
              >
                <ArrowLeft size={16} /> Previous Lesson
              </button>
            ) : <span />}

            {lesson.nextLessonId ? (
              <button
                type="button"
                className="primary-btn"
                onClick={() => navigate(`/lesson/${lesson.nextLessonId}`)}
              >
                Next Lesson <ArrowRight size={16} />
              </button>
            ) : (
              <Link to={`/course/${lesson.courseId}`} className="outline-btn">
                Return to Course Curriculum <ArrowRight size={16} />
              </Link>
            )}
          </nav>
        </article>

        <aside className="lesson-aside ae-lesson-aside">
          <div className="aside-card ae-outline-card">
            <div className="ae-outline-head">
              <h3>Course Outline</h3>
              <span className="ae-outline-pct">{courseProgressPct}%</span>
            </div>
            <p className="muted">{lesson.courseTitle}</p>
            <div className="ae-outline-progress-wrap">
              <div className="progress-line" aria-label={`Course progress ${courseProgressPct}%`}>
                <span style={{ width: `${courseProgressPct}%` }} />
              </div>
              <small>{completedInCourse} of {courseLessons.length} lessons completed</small>
            </div>
            <div className="ae-outline-list" role="navigation" aria-label="Course lessons outline">
              {outlineGroups.map(group => (
                <div key={group.number} className="ae-outline-group">
                  <div className="ae-outline-group-label">Module {group.number}: {group.title}</div>
                  {group.items.map(cl => (
                    <Link
                      key={cl.id}
                      to={`/lesson/${cl.id}`}
                      aria-current={cl.id === lesson.id ? 'page' : undefined}
                      className={`ae-outline-item ${cl.id === lesson.id ? 'current' : ''} ${cl.completed ? 'done' : ''}`}
                    >
                      <span className="ae-outline-num">
                        {cl.completed ? <Check size={13} /> : cl.globalIndex}
                      </span>
                      <span className="ae-outline-body">
                        <span className="ae-outline-title">{cl.title}</span>
                        {cl.duration && <small className="ae-outline-dur">{cl.duration}</small>}
                      </span>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="aside-card">
            <div className="aside-icon"><Accessibility /></div>
            <h3>Make it comfortable</h3>
            <p>Adjust text size, line spacing, and contrast to match your reading preferences.</p>
            <Link to="/accessibility" className="text-link">
              Open accessibility settings <ArrowRight size={14} />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Progress() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [courseActivity, setCourseActivity] = useState({})
  const [quizAverages, setQuizAverages] = useState({})
  const [activityUnavailable, setActivityUnavailable] = useState(false)
  const [quizzesUnavailable, setQuizzesUnavailable] = useState(false)

  const load = () => {
    api.get('/progress')
      .then(r => { setData(r.data); setError('') })
      .catch(() => setError('Your progress could not be loaded. Check your connection and try again.'))

    api.get('/my-courses')
      .then(r => {
        const activity = {}
        r.data.courses.forEach(course => { activity[course.id] = course.lastActivityAt })
        setCourseActivity(activity)
        setActivityUnavailable(false)
      })
      .catch(() => setActivityUnavailable(true))

    api.get('/quizzes')
      .then(r => {
        const scores = {}
        r.data.forEach(quiz => {
          const score = quiz.bestScore?.percentage
          if (score === null || score === undefined || !Number.isFinite(Number(score))) return
          const courseId = quiz.courseId
          if (!scores[courseId]) scores[courseId] = { total: 0, count: 0 }
          scores[courseId].total += Number(score)
          scores[courseId].count += 1
        })
        const averages = {}
        Object.entries(scores).forEach(([courseId, score]) => {
          averages[courseId] = Math.round(score.total / score.count)
        })
        setQuizAverages(averages)
        setQuizzesUnavailable(false)
      })
      .catch(() => setQuizzesUnavailable(true))
  }

  useEffect(() => { load() }, [])

  if (error) {
    return (
      <>
        <PageHeading
          eyebrow="YOUR ACHIEVEMENTS"
          title="My Progress"
          description="Track your completion rate, study time, and module mastery across all enrolled Cyber Security courses."
        />
        <PageError message={error} onRetry={load} />
      </>
    )
  }

  if (!data) return <PageSkeleton variant="table" />

  return <ProgressView data={data} quizAverages={quizAverages} courseActivity={courseActivity} quizzesUnavailable={quizzesUnavailable} activityUnavailable={activityUnavailable} formatRelativeTime={formatRelativeTime} formatLearningTime={formatLearningTime} />
}

function CourseActionsMenu({ course, onView, onDuplicate, onToggleStatus, onManageLessons, onDelete }) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)

  useLayoutEffect(() => {
    if (!open) return
    const positionMenu = () => {
      const trigger = triggerRef.current?.getBoundingClientRect()
      const menu = menuRef.current?.getBoundingClientRect()
      if (!trigger || !menu) return
      setPosition({
        left: Math.max(8, Math.min(trigger.right - menu.width, window.innerWidth - menu.width - 8)),
        top: trigger.bottom + menu.height + 8 <= window.innerHeight
          ? trigger.bottom + 4
          : Math.max(8, trigger.top - menu.height - 4)
      })
    }
    const closeOutside = event => {
      if (!triggerRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false)
    }
    positionMenu()
    menuRef.current?.querySelector('button')?.focus()
    window.addEventListener('resize', positionMenu)
    window.addEventListener('scroll', positionMenu, true)
    document.addEventListener('pointerdown', closeOutside)
    return () => {
      window.removeEventListener('resize', positionMenu)
      window.removeEventListener('scroll', positionMenu, true)
      document.removeEventListener('pointerdown', closeOutside)
    }
  }, [open])

  const closeAndRun = action => {
    setOpen(false)
    triggerRef.current?.focus()
    action()
  }

  const handleKeyDown = event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      const items = [...menuRef.current.querySelectorAll('button')]
      const index = items.indexOf(document.activeElement)
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
        (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      items[next]?.focus()
    } else if (event.key === 'Tab') {
      setOpen(false)
      triggerRef.current?.focus()
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="ae-console-more"
        aria-label="More actions"
        title={`More actions for ${course.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => { setPosition(null); setOpen(value => !value) }}
      ><MoreHorizontal size={20} aria-hidden="true" /></button>
      {open && createPortal(
        <div
          ref={menuRef}
          className="ae-console-menu"
          role="menu"
          aria-label={`Actions for ${course.title}`}
          onKeyDown={handleKeyDown}
          style={{ left: position?.left ?? 0, top: position?.top ?? 0 }}
        >
          <button type="button" role="menuitem" onClick={() => closeAndRun(onView)}>View</button>
          <button type="button" role="menuitem" onClick={() => closeAndRun(onDuplicate)}>Duplicate</button>
          <button type="button" role="menuitem" onClick={() => closeAndRun(onToggleStatus)}>{course.status === 'Published' ? 'Unpublish' : 'Publish'}</button>
          <button type="button" role="menuitem" onClick={() => closeAndRun(onManageLessons)}>Manage lessons</button>
          <button type="button" role="menuitem" onClick={() => closeAndRun(onDelete)}>Delete</button>
        </div>,
        document.body
      )}
    </>
  )
}

function Admin({ notify }) {
  const location = useLocation()
  const navigate = useNavigate()
  const courseFormRef = useRef(null)
  const [focusCourseForm, setFocusCourseForm] = useState(false)
  const [courses, setCourses] = useState([])
  const [activeTab, setActiveTab] = useState('courses')
  const tabsRef = useRef({})
  const [loadingCourses, setLoadingCourses] = useState(true)
  const [courseSearch, setCourseSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [difficultyFilter, setDifficultyFilter] = useState('All')
  const [currentPage, setCurrentPage] = useState(1)
  const [showCreate, setShowCreate] = useState(false)
  const [editingCourse, setEditingCourse] = useState(null)
  const [managingCourseId, setManagingCourseId] = useState(null)
  const [managedCourseDetail, setManagedCourseDetail] = useState(null)
  const [lessonForm, setLessonForm] = useState({
    id: null,
    module_number: 1,
    module_title: 'Module 1: Core Foundations',
    title: '',
    duration: '25 min',
    video_title: '',
    video_channel: '',
    video_url: '',
    content: ''
  })
  const [showLessonForm, setShowLessonForm] = useState(false)
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Cyber Security',
    level: 'Beginner',
    duration: '12 hours',
    status: 'Published',
    thumbnail: 'shield-lock'
  })
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [confirmState, setConfirmState] = useState(null)

  const load = () =>
    api.get('/admin/courses')
      .then(r => { setCourses(r.data); setLoadError('') })
      .catch(() => setLoadError('Course management could not be loaded. Check your connection and try again.'))
      .finally(() => setLoadingCourses(false))

  useEffect(() => { load() }, [])

  const loadManagedCourse = courseId => {
    api.get(`/courses/${courseId}`)
      .then(r => setManagedCourseDetail(r.data))
      .catch(() => notify('Could not load course lessons'))
  }

  const handleCreateOrUpdateCourse = async e => {
    e.preventDefault()
    setError('')
    try {
      if (editingCourse) {
        await api.put(`/admin/courses/${editingCourse.id}`, form)
        notify('Course updated successfully')
        setEditingCourse(null)
      } else {
        await api.post('/admin/courses', form)
        notify('Course created successfully')
        setShowCreate(false)
      }
      setForm({
        title: '',
        description: '',
        category: 'Cyber Security',
        level: 'Beginner',
        duration: '12 hours',
        status: 'Published',
        thumbnail: 'shield-lock'
      })
      load()
    } catch (e) {
      setError(e.response?.data?.error || 'Could not save course')
    }
  }

  const togglePublishStatus = async course => {
    const nextStatus = course.status === 'Published' ? 'Draft' : 'Published'
    try {
      await api.put(`/admin/courses/${course.id}`, { status: nextStatus })
      notify(`Course "${course.title}" is now ${nextStatus}`)
      load()
    } catch (e) {
      notify(e.response?.data?.error || 'Could not update course status')
    }
  }

  const removeCourse = course => {
    setConfirmState({
      title: 'Delete Course',
      message: `Are you sure you want to permanently delete "${course.title}" and all of its lessons? This action cannot be undone.`,
      confirmLabel: 'Delete Course',
      onConfirm: async () => {
        setConfirmState(null)
        try {
          await api.delete(`/admin/courses/${course.id}`)
          if (managingCourseId === course.id) {
            setManagingCourseId(null)
            setManagedCourseDetail(null)
          }
          load()
          notify('Course deleted')
        } catch (e) {
          notify(e.response?.data?.error || 'Delete failed')
        }
      }
    })
  }

  const startEditCourse = c => {
    setEditingCourse(c)
    setShowCreate(false)
    setForm({
      title: c.title || '',
      description: c.description || '',
      category: c.category || 'Cyber Security',
      level: c.level || 'Beginner',
      duration: c.duration || '12 hours',
      status: c.status || 'Published',
      thumbnail: c.thumbnail || 'shield-lock'
    })
  }

  const startCreateCourse = () => {
    setActiveTab('courses')
    setEditingCourse(null)
    setShowCreate(true)
    setForm({
      title: '',
      description: '',
      category: 'Cyber Security',
      level: 'Beginner',
      duration: '12 hours',
      status: 'Published',
      thumbnail: 'shield-lock'
    })
    setFocusCourseForm(true)
  }

  useEffect(() => {
    const action = location.state?.courseAction
    if (!action || loadingCourses || loadError) return
    if (action === 'create') {
      startCreateCourse()
    } else if (action === 'edit') {
      const course = courses.find(item => item.id === location.state.courseId)
      if (course) {
        setActiveTab('courses')
        startEditCourse(course)
        setFocusCourseForm(true)
      } else {
        notify('This course could not be found.')
      }
    }
    navigate(location.pathname, { replace: true, state: null })
  }, [location.state, location.pathname, loadingCourses, loadError, courses, navigate, notify])

  useEffect(() => {
    if (focusCourseForm && (showCreate || editingCourse)) {
      courseFormRef.current?.focus()
      setFocusCourseForm(false)
    }
  }, [focusCourseForm, showCreate, editingCourse])

  const toggleManageLessons = courseId => {
    if (managingCourseId === courseId) {
      setManagingCourseId(null)
      setManagedCourseDetail(null)
      setShowLessonForm(false)
    } else {
      setManagingCourseId(courseId)
      setManagedCourseDetail(null)
      setShowLessonForm(false)
      loadManagedCourse(courseId)
    }
  }

  const handleSaveLesson = async e => {
    e.preventDefault()
    try {
      if (lessonForm.id) {
        await api.put(`/admin/lessons/${lessonForm.id}`, lessonForm)
        notify('Lesson updated')
      } else {
        await api.post(`/admin/courses/${managingCourseId}/lessons`, lessonForm)
        notify('Lesson added to course')
      }
      setShowLessonForm(false)
      setLessonForm({
        id: null,
        module_number: 1,
        module_title: 'Module 1: Core Foundations',
        title: '',
        duration: '25 min',
        video_title: '',
        video_channel: '',
        video_url: '',
        content: ''
      })
      loadManagedCourse(managingCourseId)
      load()
    } catch (err) {
      notify(err.response?.data?.error || 'Could not save lesson')
    }
  }

  const handleEditLesson = async lessonSummary => {
    try {
      const { data } = await api.get(`/lessons/${lessonSummary.id}`)
      setLessonForm({
        id: data.id,
        module_number: data.module_number || 1,
        module_title: data.module_title || 'Module 1',
        title: data.title || '',
        duration: data.duration || '25 min',
        video_title: data.video_title || '',
        video_channel: data.video_channel || '',
        video_url: data.video_url || '',
        content: data.content || '',
        position: data.position || 1
      })
      setShowLessonForm(true)
    } catch {
      notify('Could not load lesson details for editing')
    }
  }

  const handleDeleteLesson = lessonItem => {
    setConfirmState({
      title: 'Delete Lesson',
      message: `Are you sure you want to delete "${lessonItem.title}"? Learner progress for this lesson will also be removed.`,
      confirmLabel: 'Delete Lesson',
      onConfirm: async () => {
        setConfirmState(null)
        try {
          await api.delete(`/admin/lessons/${lessonItem.id}`)
          notify('Lesson deleted')
          loadManagedCourse(managingCourseId)
          load()
        } catch (e) {
          notify(e.response?.data?.error || 'Could not delete lesson')
        }
      }
    })
  }

  const handleMoveLesson = async (lesson, direction) => {
    const newPos = Math.max(1, (lesson.position || 1) + direction)
    try {
      await api.put(`/admin/lessons/${lesson.id}`, { position: newPos })
      loadManagedCourse(managingCourseId)
    } catch {
      notify('Could not reorder lesson')
    }
  }

  const duplicateCourse = async course => {
    try {
      await api.post(`/admin/courses/${course.id}/duplicate`)
      notify(`A draft copy of "${course.title}" was created. Its quizzes are drafts.`)
      load()
    } catch (error) {
      notify(error.response?.data?.error || 'Could not duplicate the course')
    }
  }

  const handleTabKeyDown = event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 'courses' : event.key === 'End' ? 'students' :
      activeTab === 'courses' ? 'students' : 'courses'
    setActiveTab(next)
    tabsRef.current[next]?.focus()
  }

  const courseCategories = useMemo(
    () => [...new Set(courses.map(course => course.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [courses]
  )
  const filteredCourses = useMemo(() => {
    const query = courseSearch.trim().toLowerCase()
    return courses.filter(course => {
      const matchesSearch = !query || [course.title, course.category, course.level]
        .some(value => String(value || '').toLowerCase().includes(query))
      const matchesCategory = categoryFilter === 'All' || course.category === categoryFilter
      const matchesStatus = statusFilter === 'All' || course.status === statusFilter
      const matchesDifficulty = difficultyFilter === 'All' || course.level === difficultyFilter
      return matchesSearch && matchesCategory && matchesStatus && matchesDifficulty
    })
  }, [courses, courseSearch, categoryFilter, statusFilter, difficultyFilter])
  const totalModules = useMemo(
    () => courses.reduce((sum, c) => sum + (Number(c.moduleCount) || 0), 0),
    [courses]
  )
  const totalLessons = useMemo(
    () => courses.reduce((sum, c) => sum + (Number(c.lessonCount) || 0), 0),
    [courses]
  )
  const totalEnrollments = useMemo(
    () => courses.reduce((sum, c) => sum + (Number(c.enrollments) || 0), 0),
    [courses]
  )
  const pageSize = 10
  const pageCount = Math.max(1, Math.ceil(filteredCourses.length / pageSize))
  const activePage = Math.min(currentPage, pageCount)
  const visibleCourses = filteredCourses.slice((activePage - 1) * pageSize, activePage * pageSize)

  return (
    <div className="simple-page simple-admin">
      <header className="simple-heading ae-console-header">
        <div>
          <h1>Admin Console</h1>
          <p>Manage courses and student accounts.</p>
        </div>
        <button type="button" className="simple-primary" onClick={startCreateCourse}>
          <Plus size={16} aria-hidden="true" /> Add new course
        </button>
      </header>
      <div className="ae-console-tabs" role="tablist" aria-label="Administration" onKeyDown={handleTabKeyDown}>
        {['courses', 'students'].map(tab => (
          <button
            key={tab}
            ref={element => { tabsRef.current[tab] = element }}
            id={`admin-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`admin-panel-${tab}`}
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => setActiveTab(tab)}
          >{tab === 'courses' ? 'Courses' : 'Students'}</button>
        ))}
      </div>
      <div id="admin-panel-courses" role="tabpanel" aria-labelledby="admin-tab-courses" hidden={activeTab !== 'courses'} className="ae-admin-page simple-admin-management ae-console-courses">

      {(showCreate || editingCourse) && (
        <form ref={courseFormRef} tabIndex="-1" className="admin-form panel" onSubmit={handleCreateOrUpdateCourse}>
          <h3>{editingCourse ? `Edit Course: ${editingCourse.title}` : 'Create a New Cyber Security Course'}</h3>
          <div className="form-grid">
            <label>
              Course Title
              <input
                required
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Cloud Security Architecture"
              />
            </label>
            <label>
              Category
              <input
                required
                value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}
              />
            </label>
            <label>
              Difficulty Level
              <select value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}>
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </label>
            <label>
              Estimated Duration
              <input
                value={form.duration}
                onChange={e => setForm({ ...form, duration: e.target.value })}
                placeholder="e.g., 12 hours"
              />
            </label>
            <label>
              Publication Status
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                <option value="Published">Published (Visible to Students)</option>
                <option value="Draft">Draft (Hidden from Students)</option>
              </select>
            </label>
            <label>
              Thumbnail Artwork Theme
              <select value={form.thumbnail} onChange={e => setForm({ ...form, thumbnail: e.target.value })}>
                <option value="shield-lock">Cyber Shield &amp; Lock</option>
                <option value="network-nodes">Network Topology Nodes</option>
                <option value="code-shield">Secure Code Laptop</option>
                <option value="web-security">Web Application Firewall</option>
                <option value="forensics-ir">Digital Forensics &amp; Telemetry</option>
              </select>
            </label>
            <label className="wide">
              Course Description
              <textarea
                required
                rows="3"
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
              />
            </label>
          </div>
          {error && <div className="form-error">{error}</div>}
          <div className="ae-admin-form-actions">
            <button type="submit" className="primary-btn">
              {editingCourse ? 'Save Course Changes' : 'Create Course'}
            </button>
            <button
              type="button"
              className="outline-btn"
              onClick={() => { setShowCreate(false); setEditingCourse(null) }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loadError ? <PageError message={loadError} onRetry={load} /> : loadingCourses ? <p role="status">Loading courses...</p> : (
        <section aria-label="Course catalog">
            <div className="ae-console-toolbar">
              <label className="ae-console-search">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  value={courseSearch}
                  onChange={e => { setCourseSearch(e.target.value); setCurrentPage(1) }}
                  placeholder="Search courses"
                  aria-label="Search courses"
                />
              </label>

              <select
                className="ae-console-select"
                value={categoryFilter}
                onChange={e => { setCategoryFilter(e.target.value); setCurrentPage(1) }}
                aria-label="Filter by category"
              >
                <option value="All">All categories</option>
                {courseCategories.map(category => <option key={category} value={category}>{category}</option>)}
              </select>

              <select
                className="ae-console-select"
                value={statusFilter}
                onChange={e => { setStatusFilter(e.target.value); setCurrentPage(1) }}
                aria-label="Filter by publication status"
              >
                <option value="All">All statuses</option>
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
              </select>

              <select
                className="ae-console-select"
                value={difficultyFilter}
                onChange={e => { setDifficultyFilter(e.target.value); setCurrentPage(1) }}
                aria-label="Filter by difficulty"
              >
                <option value="All">All levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

          <div
            className="simple-table-wrap ae-console-table-wrap"
            role="region"
            aria-label="Course catalog table. Scroll horizontally to view all columns."
            tabIndex="0"
          >
            <table className="simple-table ae-console-table">
              <thead>
                <tr>
                  <th scope="col">Course</th>
                  <th scope="col">Category</th>
                  <th scope="col">Level</th>
                  <th scope="col">Modules</th>
                  <th scope="col">Lessons</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleCourses.length === 0 ? (
                  <tr>
                    <td className="ae-admin-empty" colSpan={7}>No courses match these filters.</td>
                  </tr>
                ) : visibleCourses.map(c => (
                  <React.Fragment key={c.id}>
                    <tr>
                      <th scope="row">{c.title}</th>
                      <td>{c.category || 'Uncategorized'}</td>
                      <td>{c.level || '—'}</td>
                      <td>{c.moduleCount}</td>
                      <td>{c.lessonCount}</td>
                      <td data-label="Status">
                        <button
                          type="button"
                          className={`ae-console-status ${c.status === 'Published' ? 'published' : ''}`}
                          onClick={() => togglePublishStatus(c)}
                          aria-label={`Change ${c.title} status from ${c.status} to ${c.status === 'Published' ? 'Draft' : 'Published'}`}
                          title="Toggle publication status"
                        >
                          {c.status}
                        </button>
                      </td>
                      <td data-label="Actions">
                        <div className="ae-console-actions">
                          <button type="button" className="ae-console-edit" onClick={() => { startEditCourse(c); setFocusCourseForm(true) }} aria-label={`Edit ${c.title}`}>Edit</button>
                          <CourseActionsMenu
                            course={c}
                            onView={() => navigate(`/course/${c.id}`)}
                            onDuplicate={() => duplicateCourse(c)}
                            onToggleStatus={() => togglePublishStatus(c)}
                            onManageLessons={() => toggleManageLessons(c.id)}
                            onDelete={() => removeCourse(c)}
                          />
                        </div>
                      </td>
                    </tr>

                    {managingCourseId === c.id && managedCourseDetail && (
                      <tr className="ae-admin-lessons-row">
                        <td colSpan={7}>
                          <div className="ae-admin-lessons-drawer" id={`admin-lessons-${c.id}`}>
                            <div className="ae-drawer-head">
                              <div>
                                <h4>Lessons in {c.title}</h4>
                                <small>{managedCourseDetail.lessons?.length || 0} lessons configured</small>
                              </div>
                              <button
                                type="button"
                                className="primary-btn small-btn"
                                onClick={() => {
                                  setLessonForm({
                                    id: null,
                                    module_number: 1,
                                    module_title: 'Module 1: Core Concepts',
                                    title: '',
                                    duration: '25 min',
                                    video_title: '',
                                    video_channel: '',
                                    video_url: '',
                                    content: '## 1. Detailed Introduction\nProvide lesson introduction here.\n\n## 2. Learning Objectives\n- Objective 1'
                                  })
                                  setShowLessonForm(!showLessonForm)
                                }}
                              >
                                <Plus size={14} /> {showLessonForm ? 'Close Lesson Editor' : 'Add Lesson'}
                              </button>
                            </div>

                            {showLessonForm && (
                              <form className="ae-lesson-editor-form" onSubmit={handleSaveLesson}>
                                <h5>{lessonForm.id ? 'Edit Lesson' : 'Add New Lesson'}</h5>
                                <div className="form-grid">
                                  <label>
                                    Module Number
                                    <input
                                      type="number"
                                      min="1"
                                      max="12"
                                      required
                                      value={lessonForm.module_number}
                                      onChange={e => setLessonForm({ ...lessonForm, module_number: Number(e.target.value) })}
                                    />
                                  </label>
                                  <label>
                                    Module Title
                                    <input
                                      required
                                      value={lessonForm.module_title}
                                      onChange={e => setLessonForm({ ...lessonForm, module_title: e.target.value })}
                                    />
                                  </label>
                                  <label>
                                    Lesson Title
                                    <input
                                      required
                                      value={lessonForm.title}
                                      onChange={e => setLessonForm({ ...lessonForm, title: e.target.value })}
                                    />
                                  </label>
                                  <label>
                                    Estimated Duration
                                    <input
                                      value={lessonForm.duration}
                                      onChange={e => setLessonForm({ ...lessonForm, duration: e.target.value })}
                                    />
                                  </label>
                                  <label>
                                    Video Title (Optional)
                                    <input
                                      value={lessonForm.video_title}
                                      onChange={e => setLessonForm({ ...lessonForm, video_title: e.target.value })}
                                    />
                                  </label>
                                  <label>
                                    Video URL (optional YouTube link)
                                    <input
                                      value={lessonForm.video_url}
                                      onChange={e => setLessonForm({ ...lessonForm, video_url: e.target.value })}
                                      placeholder="https://www.youtube.com/watch?v=..."
                                    />
                                  </label>
                                  <label className="wide">
                                    Lesson Content (Structured Markdown)
                                    <textarea
                                      rows="6"
                                      required
                                      value={lessonForm.content}
                                      onChange={e => setLessonForm({ ...lessonForm, content: e.target.value })}
                                    />
                                  </label>
                                </div>
                                <div className="ae-admin-form-actions">
                                  <button type="submit" className="primary-btn small-btn">Save Lesson</button>
                                  <button type="button" className="outline-btn small-btn" onClick={() => setShowLessonForm(false)}>Cancel</button>
                                </div>
                              </form>
                                                  )}

                                                  <div className="ae-admin-lesson-list">
                              {(managedCourseDetail.lessons || []).map(l => (
                                <div key={l.id} className="ae-admin-lesson-item">
                                  <span className="ae-admin-lesson-mod">M{l.module_number || 1}</span>
                                  <div className="ae-admin-lesson-text">
                                    <b>{l.title}</b>
                                    <small>{l.module_title} · {l.duration} {l.video_url ? '· Video Linked' : ''}</small>
                                  </div>
                                  <div className="ae-admin-row-actions">
                                    <button
                                      type="button"
                                      className="icon-button"
                                      onClick={() => handleMoveLesson(l, -1)}
                                      aria-label={`Move ${l.title} up`}
                                      title="Move up"
                                    >
                                      <ChevronUp size={16} />
                                    </button>
                                    <button
                                      type="button"
                                      className="icon-button"
                                      onClick={() => handleMoveLesson(l, 1)}
                                      aria-label={`Move ${l.title} down`}
                                      title="Move down"
                                    >
                                      <ChevronDown size={16} />
                                    </button>
                                    <button type="button" className="outline-btn small-btn" onClick={() => handleEditLesson(l)}>Edit</button>
                                    <button type="button" className="danger-link" onClick={() => handleDeleteLesson(l)}>Delete</button>
                                  </div>
                                </div>
                              ))}
                            </div>
                                    </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ae-console-pagination">
            <span aria-live="polite">
              Showing {filteredCourses.length === 0 ? 0 : (activePage - 1) * pageSize + 1}–{Math.min(activePage * pageSize, filteredCourses.length)} of {filteredCourses.length} courses · {totalModules} modules · {totalLessons} lessons · {totalEnrollments} enrollments
            </span>
            <nav className="ae-console-page-controls" aria-label="Course catalog pagination">
              <button type="button" className="simple-secondary" onClick={() => setCurrentPage(activePage - 1)} disabled={activePage === 1}>
                Previous
              </button>
              <button type="button" className="simple-secondary" onClick={() => setCurrentPage(activePage + 1)} disabled={activePage === pageCount}>
                Next
              </button>
            </nav>
          </div>
        </section>
      )}
      </div>
      <div id="admin-panel-students" role="tabpanel" aria-labelledby="admin-tab-students" hidden={activeTab !== 'students'}>
        {activeTab === 'students' && <Students notify={notify} embedded />}
      </div>

      <ConfirmDialog
        consoleStyle
        open={!!confirmState}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  )
}

function Students({ notify, embedded = false }) {
  const location = useLocation()
  const [rows, setRows] = useState(null)
  const [search, setSearch] = useState(() => embedded ? '' : new URLSearchParams(location.search).get('q') || '')
  const [statusFilter, setStatusFilter] = useState('All')
  const [error, setError] = useState('')
  const requestIdRef = useRef(0)

  useEffect(() => {
    if (!embedded) setSearch(new URLSearchParams(location.search).get('q') || '')
  }, [embedded, location.search])

  const load = () => {
    const requestId = ++requestIdRef.current
    return api.get('/admin/students')
      .then(r => {
        if (requestId === requestIdRef.current) { setRows(r.data); setError('') }
      })
      .catch(() => {
        if (requestId === requestIdRef.current) setError('Student accounts could not be loaded. Check your connection and try again.')
      })
  }

  useEffect(() => {
    load()
    const refresh = () => { if (document.visibilityState === 'visible') load() }
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, 30000)
    return () => {
      requestIdRef.current++
      window.removeEventListener('focus', refresh)
      window.clearInterval(timer)
    }
  }, [])

  const toggleStatus = async student => {
    const nextStatus = student.status === 'active' ? 'suspended' : 'active'
    try {
      await api.put(`/admin/students/${student.id}`, { status: nextStatus })
      notify?.(`Account for ${student.name} set to ${nextStatus}`)
      load()
    } catch (e) {
      notify?.(e.response?.data?.error || 'Could not update student status')
    }
  }

  const filtered = (rows || []).filter(s => {
    const matchesSearch = (s.name + ' ' + s.email).toLowerCase().includes(search.toLowerCase())
    const matchesStatus = statusFilter === 'All' || s.status === statusFilter
    return matchesSearch && matchesStatus
  })

  return (
    <>
      {!embedded && <div className="ae-students-header">
        <div className="ae-students-title">
          <span className="eyebrow">ADMINISTRATION</span>
          <h1>Student Accounts</h1>
        </div>
        <div className="ae-students-kpis" aria-label="Student account summary">
          <span className="ae-students-kpi ae-students-kpi-total">
            <b>{rows === null ? '—' : rows.length}</b> Total {rows?.length === 1 ? 'Student' : 'Students'}
          </span>
          <span className="ae-students-kpi ae-students-kpi-active">
            <b>{rows === null ? '—' : rows.filter(student => student.status === 'active').length}</b> Active
          </span>
          <span className="ae-students-kpi ae-students-kpi-suspended">
            <b>{rows === null ? '—' : rows.filter(student => student.status === 'suspended').length}</b> Suspended
          </span>
        </div>
      </div>}

      <section className={embedded ? 'ae-console-student-panel' : 'panel ae-students-panel'} aria-label="Registered learners">
        <div className={embedded ? 'ae-console-toolbar' : 'ae-students-toolbar'} role="search" aria-label="Filter student accounts">
          {!embedded && <h2>Registered Learners ({rows === null ? '…' : filtered.length})</h2>}
          <div className={embedded ? 'ae-console-toolbar' : 'ae-students-controls'}>
            <div className={embedded ? 'ae-console-search' : 'search-box ae-library-search ae-students-search'}>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search students by name or email"
                placeholder="Search student name or email..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className={embedded ? 'ae-console-more' : 'icon-button ae-search-clear'}
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <select
              className={embedded ? 'ae-console-select' : 'ae-students-status'}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label="Filter by account status"
            >
              <option value="All">All Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
            {(search || statusFilter !== 'All') && (
              <button
                type="button"
                className={embedded ? 'simple-secondary' : 'ae-students-reset'}
                onClick={() => { setSearch(''); setStatusFilter('All') }}
              >
                <RotateCcw size={13} aria-hidden="true" /> Reset
              </button>
            )}
          </div>
        </div>

        {error ? (
          <div className="ae-students-state"><PageError message={error} onRetry={load} /></div>
        ) : rows === null ? (
          <div className="ae-students-state"><PageSkeleton variant="table" /></div>
        ) : filtered.length ? (
          <div className={embedded ? 'simple-table-wrap ae-console-table-wrap' : 'ae-students-table-wrap'} role={embedded ? 'region' : undefined} aria-label={embedded ? 'Student accounts table. Scroll horizontally to view all columns.' : undefined} tabIndex={embedded ? 0 : undefined}>
            <table className={embedded ? 'simple-table ae-console-table' : 'ae-students-table'}>
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">Enrolled Courses</th>
                  <th scope="col">Lessons Completed</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(student => (
                  <tr key={student.id}>
                    <td>
                      <div className={embedded ? 'ae-console-student-name' : 'ae-student-identity'}>
                        {!embedded && <div className="avatar" aria-hidden="true">{initialsForName(student.name)}</div>}
                        <div className={embedded ? '' : 'ae-student-name'}>
                          <b>{student.name}</b>
                          <small>{student.email}</small>
                        </div>
                      </div>
                    </td>
                    <td><span className={embedded ? undefined : 'count-pill'}>{student.enrollments} {student.enrollments === 1 ? 'course' : 'courses'}</span></td>
                    <td>{student.completed} {student.completed === 1 ? 'lesson' : 'lessons'}</td>
                    <td>{embedded ? <span className="ae-console-status">{student.status === 'active' ? 'Active' : 'Suspended'}</span> : <StatusBadge status={student.status === 'active' ? 'Active' : 'Suspended'} />}</td>
                    <td>
                      <div className="ae-student-actions">
                        <button
                          type="button"
                          className={embedded ? 'simple-secondary' : 'outline-btn ae-student-action'}
                          onClick={() => toggleStatus(student)}
                        >
                          {student.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : embedded ? (
          <div className="simple-table-wrap ae-console-student-empty">
            <p>No matching student accounts.</p>
            {(search || statusFilter !== 'All') && <button type="button" className="simple-secondary" onClick={() => { setSearch(''); setStatusFilter('All') }}>Reset filters</button>}
          </div>
        ) : (
          <div className="ae-students-state">
            <Empty
              icon={Users}
              title="No matching student accounts"
              text="Try a different search term or status filter."
              action={
                (search || statusFilter !== 'All') ? (
                  <button
                    type="button"
                    className="outline-btn small-btn"
                    onClick={() => { setSearch(''); setStatusFilter('All') }}
                  >
                    <RotateCcw size={14} /> Reset filters
                  </button>
                ) : null
              }
            />
          </div>
        )}
      </section>
    </>
  )
}

function StatusBadge({ status }) {
  const key = String(status || 'Not Started').toLowerCase().replace(/\s+/g, '-')
  const isPositive = key === 'completed' || key === 'published' || key === 'active'
  const isProgress = key === 'in-progress' || key === 'available'
  const isWarning = key === 'draft' || key === 'suspended'
  const toneClass = isPositive
    ? 'ae-status-success'
    : isProgress
    ? 'ae-status-info'
    : isWarning
    ? 'ae-status-warning'
    : 'ae-status-neutral'

  return (
    <span className={`ae-status-badge ${toneClass}`}>
      {isPositive && <Check size={12} aria-hidden="true" />}
      {isProgress && <Clock3 size={12} aria-hidden="true" />}
      <span>{status}</span>
    </span>
  )
}

function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', onConfirm, onCancel, consoleStyle = false }) {
  const cancelRef = useRef(null)
  useEffect(() => {
    if (!open || !consoleStyle) return
    const previous = document.activeElement
    cancelRef.current?.focus()
    return () => { if (previous?.isConnected) previous.focus() }
  }, [open, consoleStyle])

  useEffect(() => {
    if (!open) return
    const onKey = e => {
      if (e.key === 'Escape') onCancel?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null

  return (
    <div className={`ae-modal-backdrop ${consoleStyle ? 'ae-console-confirm' : ''}`} role="presentation" onClick={onCancel}>
      <div
        className="ae-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ae-confirm-title"
        aria-describedby="ae-confirm-desc"
        onClick={e => e.stopPropagation()}
        onKeyDown={consoleStyle ? event => {
          if (event.key !== 'Tab') return
          const buttons = [...event.currentTarget.querySelectorAll('button:not(:disabled)')]
          if (event.shiftKey && document.activeElement === buttons[0]) {
            event.preventDefault()
            buttons[buttons.length - 1]?.focus()
          } else if (!event.shiftKey && document.activeElement === buttons[buttons.length - 1]) {
            event.preventDefault()
            buttons[0]?.focus()
          }
        } : undefined}
      >
        <div className="ae-modal-head">
          <h3 id="ae-confirm-title">{title}</h3>
          <button type="button" className="icon-button" onClick={onCancel} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>
        <p id="ae-confirm-desc" className="ae-modal-body">{message}</p>
        <div className="ae-modal-actions">
          <button ref={cancelRef} type="button" className="outline-btn small-btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="ae-danger-btn small-btn" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

function PageSkeleton({ variant = 'grid' }) {
  return (
    <div className="ae-skeleton-wrap" role="status" aria-busy="true" aria-label="Loading content">
      {variant === 'dashboard' && (
        <>
          <div className="ae-skel ae-skel-title" />
          <div className="ae-skel ae-skel-hero" />
          <div className="ae-skel-stats">
            <div className="ae-skel ae-skel-stat" />
            <div className="ae-skel ae-skel-stat" />
            <div className="ae-skel ae-skel-stat" />
            <div className="ae-skel ae-skel-stat" />
          </div>
          <div className="ae-skel-grid">
            <div className="ae-skel ae-skel-card" />
            <div className="ae-skel ae-skel-card" />
            <div className="ae-skel ae-skel-card" />
          </div>
        </>
      )}
      {variant === 'grid' && (
        <div className="ae-skel-grid">
          <div className="ae-skel ae-skel-card" />
          <div className="ae-skel ae-skel-card" />
          <div className="ae-skel ae-skel-card" />
        </div>
      )}
      {variant === 'detail' && (
        <>
          <div className="ae-skel ae-skel-hero" />
          <div className="ae-skel ae-skel-panel" />
          <div className="ae-skel ae-skel-panel" />
        </>
      )}
      {variant === 'lesson' && (
        <div className="ae-skel-lesson">
          <div className="ae-skel ae-skel-article" />
          <div className="ae-skel ae-skel-aside" />
        </div>
      )}
      {variant === 'table' && (
        <>
          <div className="ae-skel-stats">
            <div className="ae-skel ae-skel-stat" />
            <div className="ae-skel ae-skel-stat" />
            <div className="ae-skel ae-skel-stat" />
            <div className="ae-skel ae-skel-stat" />
          </div>
          <div className="ae-skel ae-skel-panel" />
        </>
      )}
      <span className="sr-only">Loading your workspace…</span>
    </div>
  )
}

function Empty({ icon: Icon = BookOpen, title, text, link, linkText, action }) {
  return (
    <div className="empty-state">
      <div><Icon size={25} /></div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
      {link && (
        <Link to={link} className="text-link">
          {linkText} <ArrowRight size={15} />
        </Link>
      )}
    </div>
  )
}

function PageError({ message, onRetry }) {
  return (
    <div className="page-error" role="alert">
      <div><CircleHelp size={22} /></div>
      <p>{message}</p>
      <button type="button" className="outline-btn small-btn" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}

function Loading() {
  return (
    <div className="loading">
      <div className="spinner" />
      Preparing your learning space…
    </div>
  )
}
