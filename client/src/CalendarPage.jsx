import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Clock3,
  Columns3,
  Edit3,
  FileCheck2,
  FlaskConical,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Square,
  Trash2,
  Users,
  Volume2,
  X
} from 'lucide-react'
import api from './api'
import './calendar.css'

export const CALENDAR_EVENT_TYPES = [
  {
    value: 'Assignment Deadline',
    shortLabel: 'Assignment',
    tone: 'assignment',
    icon: FileCheck2
  },
  {
    value: 'Quiz',
    shortLabel: 'Quiz',
    tone: 'quiz',
    icon: ClipboardCheck
  },
  {
    value: 'Practical Lab',
    shortLabel: 'Lab',
    tone: 'lab',
    icon: FlaskConical
  },
  {
    value: 'Workshop',
    shortLabel: 'Workshop',
    tone: 'workshop',
    icon: Users
  },
  {
    value: 'Lesson',
    shortLabel: 'Lesson',
    tone: 'lesson',
    icon: BookOpen
  },
  {
    value: 'Study Reminder',
    shortLabel: 'Reminder',
    tone: 'reminder',
    icon: Bell
  },
  {
    value: 'General Event',
    shortLabel: 'General',
    tone: 'general',
    icon: CalendarDays
  }
]

const EVENT_TYPE_MAP = Object.fromEntries(CALENDAR_EVENT_TYPES.map(t => [t.value, t]))
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const QUICK_CATEGORIES = [
  { value: 'all', label: 'All Events' },
  { value: 'Quiz', label: 'Quizzes' },
  { value: 'Assignment Deadline', label: 'Deadlines' },
  { value: 'Workshop', label: 'Workshops' }
]

export function getEventTypeMeta(type) {
  return EVENT_TYPE_MAP[type] || EVENT_TYPE_MAP['General Event']
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

export function toDateKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function toNowIsoLocal() {
  const now = new Date()
  return `${toDateKey(now)}T${pad2(now.getHours())}:${pad2(now.getMinutes())}`
}

export function parseDateKey(dateKey) {
  const [y, m, d] = String(dateKey || '').split('-').map(Number)
  if (!y || !m || !d) return new Date()
  return new Date(y, m - 1, d)
}

export function addDays(date, amount) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount)
  return next
}

export function getEventDateKey(startTime) {
  return String(startTime || '').slice(0, 10)
}

export function getEventTimePart(iso) {
  return String(iso || '').slice(11, 16)
}

export function formatTime12h(hhmm) {
  const [hStr, mStr] = String(hhmm || '00:00').split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm
  const period = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${pad2(m)} ${period}`
}

export function formatEventTimeRange(startTime, endTime) {
  const startPart = getEventTimePart(startTime)
  const endPart = getEventTimePart(endTime)
  return `${formatTime12h(startPart)} – ${formatTime12h(endPart)}`
}

export function formatDuration(startTime, endTime) {
  const startDate = new Date(startTime)
  const endDate = new Date(endTime)
  const mins = Math.round((endDate.getTime() - startDate.getTime()) / 60000)
  if (!Number.isFinite(mins) || mins <= 0) return ''
  const hrs = Math.floor(mins / 60)
  const rem = mins % 60
  if (hrs === 0) return `${rem} min`
  if (rem === 0) return `${hrs} hr`
  return `${hrs} hr ${rem} min`
}

export function formatFullDate(dateKey) {
  const d = parseDateKey(dateKey)
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })
}

export function formatShortDate(dateKey) {
  const d = parseDateKey(dateKey)
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  })
}

export function getRelativeDayLabel(dateKey, todayKey) {
  if (dateKey === todayKey) return 'Today'
  const tomorrowKey = toDateKey(addDays(parseDateKey(todayKey), 1))
  if (dateKey === tomorrowKey) return 'Tomorrow'
  const yesterdayKey = toDateKey(addDays(parseDateKey(todayKey), -1))
  if (dateKey === yesterdayKey) return 'Yesterday'
  return formatShortDate(dateKey)
}

export function buildMonthGrid(year, monthIndex, todayKey) {
  const firstDay = new Date(year, monthIndex, 1)
  const startOffset = firstDay.getDay()
  const gridStart = new Date(year, monthIndex, 1 - startOffset)
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const totalCells = startOffset + daysInMonth > 35 ? 42 : 35
  const cells = []
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i)
    const key = toDateKey(d)
    cells.push({
      date: d,
      dateKey: key,
      dayNumber: d.getDate(),
      inMonth: d.getMonth() === monthIndex,
      isToday: key === todayKey
    })
  }
  return cells
}

function buildWeekDays(anchorDate, todayKey) {
  const startOfWeek = addDays(anchorDate, -anchorDate.getDay())
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(startOfWeek, i)
    const key = toDateKey(d)
    return {
      date: d,
      dateKey: key,
      weekdayShort: WEEKDAY_SHORT[i],
      weekdayLong: WEEKDAY_LONG[i],
      dayNumber: d.getDate(),
      monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
      isToday: key === todayKey
    }
  })
}

function EventTypeBadge({ type, compact = false }) {
  const meta = getEventTypeMeta(type)
  const Icon = meta.icon
  return (
    <span className={`ae-cal-type-badge tone-${meta.tone} ${compact ? 'compact' : ''}`}>
      <Icon size={compact ? 12 : 13} aria-hidden="true" />
      <span>{compact ? meta.shortLabel : meta.value}</span>
    </span>
  )
}

function CategoryFilters({ value, onChange, label }) {
  return (
    <div className="ae-cal-category-filters" role="group" aria-label={label}>
      {QUICK_CATEGORIES.map(category => (
        <button
          key={category.value}
          type="button"
          className="ae-cal-category-chip"
          aria-pressed={value === category.value}
          onClick={() => onChange(category.value)}
        >
          {category.label}
        </button>
      ))}
    </div>
  )
}

export function CalendarPage({ user, notify }) {
  const [searchParams] = useSearchParams()
  const todayKey = useMemo(() => toDateKey(new Date()), [])
  const initialDateParam = searchParams.get('date')
  const validInitialDate = initialDateParam && /^\d{4}-\d{2}-\d{2}$/.test(initialDateParam) ? initialDateParam : todayKey

  const [view, setView] = useState('month')
  const [cursorDate, setCursorDate] = useState(() => parseDateKey(validInitialDate))
  const [selectedDateKey, setSelectedDateKey] = useState(validInitialDate)

  useEffect(() => {
    const param = searchParams.get('date')
    if (param && /^\d{4}-\d{2}-\d{2}$/.test(param)) {
      setSelectedDateKey(param)
      setCursorDate(parseDateKey(param))
    }
  }, [searchParams])

  const [events, setEvents] = useState([])
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [typeFilter, setTypeFilter] = useState('all')
  const [courseFilter, setCourseFilter] = useState('all')
  const [rangeStart, setRangeStart] = useState('')
  const [rangeEnd, setRangeEnd] = useState('')
  const [showPastEvents, setShowPastEvents] = useState(false)
  const [showExamples, setShowExamples] = useState(true)
  const requestRef = useRef(0)

  // Modals
  const [formModal, setFormModal] = useState({ open: false, mode: 'create', event: null, defaultDate: todayKey })
  const [detailEvent, setDetailEvent] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // Live region status message
  const [liveStatus, setLiveStatus] = useState('')

  // TTS for event details
  const [speakingEventId, setSpeakingEventId] = useState(null)
  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'

  const stopEventSpeech = useCallback(() => {
    if (speechSupported) window.speechSynthesis.cancel()
    setSpeakingEventId(null)
  }, [speechSupported])

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const speakEvent = useCallback(
    ev => {
      if (!speechSupported) {
        notify?.('Text-to-Speech is not supported in this browser')
        return
      }
      if (speakingEventId === ev.id) {
        stopEventSpeech()
        return
      }
      window.speechSynthesis.cancel()
      const parts = [
        `${ev.eventType}: ${ev.title}.`,
        `Scheduled on ${formatFullDate(getEventDateKey(ev.startTime))}, from ${formatEventTimeRange(ev.startTime, ev.endTime)}.`,
        ev.courseTitle ? `Course: ${ev.courseTitle}.` : '',
        ev.description ? ev.description : ''
      ].filter(Boolean)
      const u = new SpeechSynthesisUtterance(parts.join(' '))
      u.onend = () => setSpeakingEventId(null)
      u.onerror = () => setSpeakingEventId(null)
      setSpeakingEventId(ev.id)
      window.speechSynthesis.speak(u)
    },
    [speechSupported, speakingEventId, stopEventSpeech, notify]
  )

  useEffect(() => {
    api
      .get('/courses')
      .then(r => setCourses(Array.isArray(r.data) ? r.data : []))
      .catch(() => setCourses([]))
  }, [])

  const fetchCalendarData = useCallback(async () => {
    const requestId = ++requestRef.current
    setError('')
    try {
      const params = {}
      if (typeFilter !== 'all') params.type = typeFilter
      if (courseFilter !== 'all') params.courseId = courseFilter
      if (rangeStart) params.start = rangeStart
      if (rangeEnd) params.end = rangeEnd
      if (searchQuery.trim()) params.q = searchQuery.trim()

      const filteredRes = await api.get('/calendar/events', { params })
      if (requestId === requestRef.current) setEvents(Array.isArray(filteredRes.data) ? filteredRes.data : [])
    } catch (err) {
      if (requestId === requestRef.current) setError(err.response?.data?.error || 'Calendar events could not be loaded. Please try again.')
    } finally {
      if (requestId === requestRef.current) setLoading(false)
    }
  }, [typeFilter, courseFilter, rangeStart, rangeEnd, searchQuery, todayKey])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchCalendarData()
    }, searchQuery ? 180 : 0)
    return () => {
      window.clearTimeout(timer)
      requestRef.current++
    }
  }, [fetchCalendarData, searchQuery])

  const hasActiveFilters =
    typeFilter !== 'all' || courseFilter !== 'all' || Boolean(rangeStart) || Boolean(rangeEnd) || Boolean(searchQuery.trim())

  const resetFilters = () => {
    setSearchQuery('')
    setTypeFilter('all')
    setCourseFilter('all')
    setRangeStart('')
    setRangeEnd('')
    setLiveStatus('All calendar filters cleared.')
  }

  const displayEvents = useMemo(() => {
    if (!showExamples) return events
    const sampleDate = toDateKey(new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 15))
    const samples = [
      { id: 'example-deadline', title: 'Example: Course deadline', eventType: 'Assignment Deadline', startTime: `${sampleDate}T09:00`, endTime: `${sampleDate}T10:00` },
      { id: 'example-lesson', title: 'Example: New lesson release', eventType: 'Lesson', startTime: `${sampleDate}T11:00`, endTime: `${sampleDate}T12:00` },
      { id: 'example-reminder', title: 'Example: Study reminder', eventType: 'Study Reminder', startTime: `${sampleDate}T14:00`, endTime: `${sampleDate}T15:00` },
      { id: 'example-session', title: 'Example: Workshop', eventType: 'Workshop', startTime: `${toDateKey(new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 20))}T14:00`, endTime: `${toDateKey(new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 20))}T15:00` }
    ].filter(event =>
      (typeFilter === 'all' || event.eventType === typeFilter) &&
      (courseFilter === 'all' || courseFilter === 'general') &&
      (!rangeStart || getEventDateKey(event.endTime) >= rangeStart) &&
      (!rangeEnd || getEventDateKey(event.startTime) <= rangeEnd) &&
      (!searchQuery.trim() || `${event.title} ${event.eventType}`.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    ).map(event => ({
      ...event,
      description: 'Example only. This event is not saved to your calendar.',
      canManage: false,
      isCourseWide: false
    }))
    return [...events, ...samples].sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)))
  }, [events, showExamples, cursorDate, typeFilter, courseFilter, rangeStart, rangeEnd, searchQuery])

  // Group events by dateKey
  const eventsByDate = useMemo(() => {
    const map = new Map()
    for (const ev of displayEvents) {
      const key = getEventDateKey(ev.startTime)
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(ev)
    }
    return map
  }, [displayEvents])

  const selectedDayEvents = useMemo(() => eventsByDate.get(selectedDateKey) || [], [eventsByDate, selectedDateKey])

  const nowIso = toNowIsoLocal()

  const { upcomingListEvents, pastListEvents } = useMemo(() => {
    const up = []
    const past = []
    for (const ev of displayEvents) {
      if (ev.endTime < nowIso) past.push(ev)
      else up.push(ev)
    }
    past.sort((a, b) => String(b.startTime).localeCompare(String(a.startTime)))
    return { upcomingListEvents: up, pastListEvents: past }
  }, [displayEvents, nowIso])

  const monthCells = useMemo(
    () => buildMonthGrid(cursorDate.getFullYear(), cursorDate.getMonth(), todayKey),
    [cursorDate, todayKey]
  )

  const weekDays = useMemo(() => buildWeekDays(cursorDate, todayKey), [cursorDate, todayKey])

  const periodHeading = useMemo(() => {
    if (view === 'month') {
      return cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    }
    if (view === 'week') {
      const first = weekDays[0]?.date
      const last = weekDays[6]?.date
      if (!first || !last) return ''
      const sameMonth = first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear()
      if (sameMonth) {
        return `${first.toLocaleDateString('en-US', { month: 'long' })} ${first.getDate()} – ${last.getDate()}, ${last.getFullYear()}`
      }
      return `${first.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${last.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
    }
    if (view === 'day') {
      return formatFullDate(selectedDateKey)
    }
    return cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }, [view, cursorDate, weekDays, selectedDateKey])

  const goToday = () => {
    const now = new Date()
    setCursorDate(now)
    setSelectedDateKey(toDateKey(now))
    setLiveStatus(`Jumped to today, ${formatFullDate(toDateKey(now))}.`)
  }

  const goPrev = () => {
    if (view === 'month' || view === 'list') {
      const next = new Date(cursorDate.getFullYear(), cursorDate.getMonth() - 1, 1)
      setCursorDate(next)
      if (view === 'month') setSelectedDateKey(toDateKey(next))
      setLiveStatus(`Showing ${next.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}.`)
    } else if (view === 'week') {
      const next = addDays(cursorDate, -7)
      setCursorDate(next)
      setSelectedDateKey(toDateKey(next))
      setLiveStatus(`Moved to previous week.`)
    } else if (view === 'day') {
      const next = addDays(parseDateKey(selectedDateKey), -1)
      setCursorDate(next)
      setSelectedDateKey(toDateKey(next))
      setLiveStatus(`Showing ${formatFullDate(toDateKey(next))}.`)
    }
  }

  const goNext = () => {
    if (view === 'month' || view === 'list') {
      const next = new Date(cursorDate.getFullYear(), cursorDate.getMonth() + 1, 1)
      setCursorDate(next)
      if (view === 'month') setSelectedDateKey(toDateKey(next))
      setLiveStatus(`Showing ${next.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}.`)
    } else if (view === 'week') {
      const next = addDays(cursorDate, 7)
      setCursorDate(next)
      setSelectedDateKey(toDateKey(next))
      setLiveStatus(`Moved to next week.`)
    } else if (view === 'day') {
      const next = addDays(parseDateKey(selectedDateKey), 1)
      setCursorDate(next)
      setSelectedDateKey(toDateKey(next))
      setLiveStatus(`Showing ${formatFullDate(toDateKey(next))}.`)
    }
  }

  const openCreateModal = (dateKey = selectedDateKey) => {
    setDetailEvent(null)
    setFormModal({ open: true, mode: 'create', event: null, defaultDate: dateKey || todayKey })
  }

  const openEditModal = ev => {
    stopEventSpeech()
    setDetailEvent(null)
    setFormModal({ open: true, mode: 'edit', event: ev, defaultDate: getEventDateKey(ev.startTime) })
  }

  const handleSavedEvent = (savedEv, mode) => {
    setFormModal({ open: false, mode: 'create', event: null, defaultDate: todayKey })
    const evDateKey = getEventDateKey(savedEv.startTime)
    setSelectedDateKey(evDateKey)
    setCursorDate(parseDateKey(evDateKey))
    fetchCalendarData()
    notify?.(mode === 'edit' ? 'Calendar event updated' : 'Calendar event created')
    setLiveStatus(mode === 'edit' ? `Updated event ${savedEv.title}.` : `Added event ${savedEv.title}.`)
  }

  const confirmDeleteEvent = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.delete(`/calendar/events/${deleteTarget.id}`)
      stopEventSpeech()
      const deletedTitle = deleteTarget.title
      setDeleteTarget(null)
      setDetailEvent(null)
      await fetchCalendarData()
      notify?.('Calendar event deleted')
      setLiveStatus(`Deleted event ${deletedTitle}.`)
    } catch (err) {
      notify?.(err.response?.data?.error || 'Could not delete event')
    } finally {
      setDeleting(false)
    }
  }

  const selectDateAndMaybeSwitch = (dateKey, switchToDay = false) => {
    setSelectedDateKey(dateKey)
    setCursorDate(parseDateKey(dateKey))
    setLiveStatus(`Selected ${formatFullDate(dateKey)}.`)
    if (switchToDay) setView('day')
  }

  const navPrevLabel = view === 'week' ? 'Previous week' : view === 'day' ? 'Previous day' : 'Previous month'
  const navNextLabel = view === 'week' ? 'Next week' : view === 'day' ? 'Next day' : 'Next month'

  return (
    <div className={`ae-cal-page ${view === 'month' ? 'is-month-view' : ''}`}>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveStatus}
      </div>

      <header className="simple-heading">
        <h1>Calendar</h1>
      </header>
      <section className="ae-cal-toolbar" aria-label="Calendar navigation and view controls">
        <div className="ae-cal-nav-group">
          <button type="button" className="outline-btn ae-cal-today-btn" onClick={goToday}>
            Today
          </button>
          <div className="ae-cal-step-btns" role="group" aria-label="Navigate calendar period">
            <button
              type="button"
              className="icon-button ae-cal-step-btn"
              onClick={goPrev}
              aria-label={navPrevLabel}
              title={navPrevLabel}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-button ae-cal-step-btn"
              onClick={goNext}
              aria-label={navNextLabel}
              title={navNextLabel}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
          <h2 className="ae-cal-period-title">{periodHeading}</h2>
        </div>

        <div className="ae-cal-toolbar-actions">
          <div className="ae-cal-view-tabs" role="tablist" aria-label="Calendar view mode">
            {[
              { id: 'month', label: 'Month', icon: LayoutGrid },
              { id: 'week', label: 'Week', icon: Columns3 },
              { id: 'day', label: 'Day', icon: Calendar },
              { id: 'list', label: 'List', icon: List }
            ].map(tab => {
              const TabIcon = tab.icon
              const active = view === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`ae-cal-view-tab ${active ? 'active' : ''}`}
                  onClick={() => {
                    setView(tab.id)
                    setLiveStatus(`Switched to ${tab.label} view.`)
                  }}
                >
                  <TabIcon size={14} aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>

          <CategoryFilters value={typeFilter} onChange={setTypeFilter} label="Filter calendar by category" />

          <button
            type="button"
            className={`outline-btn ae-cal-filter-toggle ${filtersOpen || hasActiveFilters ? 'active' : ''}`}
            onClick={() => setFiltersOpen(open => !open)}
            aria-expanded={filtersOpen}
            aria-controls="calendar-filters"
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>Filters</span>
            {hasActiveFilters && <span className="ae-cal-filter-indicator" aria-label="Active filters" />}
          </button>

          <button
            type="button"
            className="primary-btn ae-cal-add-btn"
            onClick={() => openCreateModal(selectedDateKey)}
          >
            <Plus size={16} aria-hidden="true" />
            <span>Add Event</span>
          </button>
        </div>
      </section>

      <div className="ae-cal-secondary-controls">
        <label className="ae-cal-examples-toggle">
          <input type="checkbox" checked={showExamples} onChange={event => setShowExamples(event.target.checked)} />
          <span>Show example events (not saved)</span>
        </label>
      </div>

      <section
        id="calendar-filters"
        className="ae-cal-filters"
        aria-label="Filter calendar events"
        hidden={!filtersOpen}
      >
          <div className="ae-cal-filter-selects">
            <div className="ae-cal-filter-search ae-cal-toolbar-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search calendar events"
                placeholder="Search calendar"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="ae-cal-clear-input"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search text"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <label className="ae-cal-filter-field">
              <span className="sr-only">Filter by event type</span>
              <select
                aria-label="Filter by event type"
                value={typeFilter}
                onChange={e => setTypeFilter(e.target.value)}
              >
                <option value="all">All Event Types</option>
                {CALENDAR_EVENT_TYPES.map(t => (
                  <option key={t.value} value={t.value}>
                    {t.value}
                  </option>
                ))}
              </select>
            </label>

            <label className="ae-cal-filter-field">
              <span className="sr-only">Filter by course</span>
              <select
                aria-label="Filter by course"
                value={courseFilter}
                onChange={e => setCourseFilter(e.target.value)}
              >
                <option value="all">All Courses</option>
                <option value="general">General (No Course)</option>
                {courses.map(c => (
                  <option key={c.id} value={String(c.id)}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="ae-cal-filter-date">
              <span>From</span>
              <input
                type="date"
                aria-label="Filter start date"
                value={rangeStart}
                onChange={e => setRangeStart(e.target.value)}
              />
            </label>

            <label className="ae-cal-filter-date">
              <span>To</span>
              <input
                type="date"
                aria-label="Filter end date"
                value={rangeEnd}
                min={rangeStart || undefined}
                onChange={e => setRangeEnd(e.target.value)}
              />
            </label>

            {hasActiveFilters && (
              <button type="button" className="outline-btn ae-cal-reset-btn" onClick={resetFilters}>
                <RotateCcw size={14} aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
      </section>

      {error && (
        <div className="page-error ae-cal-error" role="alert">
          <div>
            <AlertCircle size={20} aria-hidden="true" />
          </div>
          <p>{error}</p>
          <button type="button" className="outline-btn small-btn" onClick={fetchCalendarData}>
            Try again
          </button>
        </div>
      )}

      <div className={`ae-cal-layout ${view === 'month' ? 'month-view-active' : ''} ${view === 'list' ? 'list-view-active' : ''}`}>
        <section className="ae-cal-main-panel" aria-label={`${view} calendar view`}>
          {loading ? (
            <div className="ae-cal-loading" role="status" aria-busy="true">
              <div className="spinner" />
              <span>Loading your calendar schedule…</span>
            </div>
          ) : view === 'month' ? (
            <MonthView
              cells={monthCells}
              eventsByDate={eventsByDate}
              selectedDateKey={selectedDateKey}
              onSelectDate={dateKey => selectDateAndMaybeSwitch(dateKey, false)}
              onShowAllDay={dateKey => selectDateAndMaybeSwitch(dateKey, true)}
              onEventClick={ev => setDetailEvent(ev)}
            />
          ) : view === 'week' ? (
            <WeekView
              weekDays={weekDays}
              eventsByDate={eventsByDate}
              selectedDateKey={selectedDateKey}
              onSelectDate={dateKey => selectDateAndMaybeSwitch(dateKey, false)}
              onEventClick={ev => setDetailEvent(ev)}
              onQuickAdd={dateKey => openCreateModal(dateKey)}
            />
          ) : view === 'day' ? (
            <DayView
              selectedDateKey={selectedDateKey}
              todayKey={todayKey}
              events={selectedDayEvents}
              nowIso={nowIso}
              speakingEventId={speakingEventId}
              onSpeak={speakEvent}
              onEventClick={ev => setDetailEvent(ev)}
              onEdit={openEditModal}
              onDelete={ev => setDeleteTarget(ev)}
              onQuickAdd={() => openCreateModal(selectedDateKey)}
            />
          ) : (
            <ListView
              upcomingEvents={upcomingListEvents}
              pastEvents={pastListEvents}
              todayKey={todayKey}
              showPastEvents={showPastEvents}
              onTogglePast={() => setShowPastEvents(prev => !prev)}
              hasActiveFilters={hasActiveFilters}
              onResetFilters={resetFilters}
              onEventClick={ev => setDetailEvent(ev)}
              onEdit={openEditModal}
              onDelete={ev => setDeleteTarget(ev)}
              onQuickAdd={() => openCreateModal(selectedDateKey)}
            />
          )}
        </section>
      </div>

      {/* Add / Edit Event Modal */}
      {formModal.open && (
        <EventFormModal
          mode={formModal.mode}
          initialEvent={formModal.event}
          defaultDate={formModal.defaultDate}
          courses={courses}
          user={user}
          onClose={() => setFormModal({ open: false, mode: 'create', event: null, defaultDate: todayKey })}
          onSaved={handleSavedEvent}
        />
      )}

      {/* Event Details Modal */}
      {detailEvent && (
        <EventDetailModal
          event={detailEvent}
          user={user}
          nowIso={nowIso}
          isSpeaking={speakingEventId === detailEvent.id}
          onSpeak={() => speakEvent(detailEvent)}
          onClose={() => {
            stopEventSpeech()
            setDetailEvent(null)
          }}
          onEdit={() => openEditModal(detailEvent)}
          onDelete={() => setDeleteTarget(detailEvent)}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <DeleteConfirmModal
          event={deleteTarget}
          busy={deleting}
          onCancel={() => !deleting && setDeleteTarget(null)}
          onConfirm={confirmDeleteEvent}
        />
      )}
    </div>
  )
}

function MonthView({
  cells,
  eventsByDate,
  selectedDateKey,
  onSelectDate,
  onShowAllDay,
  onEventClick
}) {
  return (
    <div className="ae-cal-month-wrap" role="region" aria-label="Monthly calendar; scroll horizontally to see all days" tabIndex="0">
      <div className="ae-cal-weekdays">
        {WEEKDAY_SHORT.map((day, idx) => (
          <div key={day} className="ae-cal-weekday" aria-label={WEEKDAY_LONG[idx]}>
            {day}
          </div>
        ))}
      </div>

      <div className="ae-cal-month-grid" aria-label="Monthly calendar">
        {cells.map(cell => {
          const dayEvents = eventsByDate.get(cell.dateKey) || []
          const isSelected = cell.dateKey === selectedDateKey
          const visibleEvents = dayEvents.slice(0, 1)
          const overflowCount = dayEvents.length - visibleEvents.length

          return (
            <div
              key={cell.dateKey}
              className={`ae-cal-day-cell ${cell.inMonth ? '' : 'outside-month'} ${cell.isToday ? 'is-today' : ''} ${
                isSelected ? 'is-selected' : ''
              }`}
              onClick={() => onSelectDate(cell.dateKey)}
            >
              <div className="ae-cal-day-top">
                <button
                  type="button"
                  className={`ae-cal-day-num-btn ${cell.isToday ? 'today-badge' : ''}`}
                  aria-current={cell.isToday ? 'date' : undefined}
                  aria-pressed={isSelected}
                  onClick={e => {
                    e.stopPropagation()
                    onSelectDate(cell.dateKey)
                  }}
                  aria-label={`${formatFullDate(cell.dateKey)}${cell.isToday ? ', Today' : ''}, ${dayEvents.length} ${
                    dayEvents.length === 1 ? 'event' : 'events'
                  }`}
                >
                  <span className="ae-cal-grid-date">{cell.dayNumber}</span>
                  <span className="ae-cal-agenda-date">{formatFullDate(cell.dateKey)}</span>
                </button>
              </div>

              <div className="ae-cal-day-events">
                {visibleEvents.map(ev => {
                  const meta = getEventTypeMeta(ev.eventType)
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      className={`ae-cal-event-chip tone-${meta.tone}`}
                      onClick={e => {
                        e.stopPropagation()
                        onEventClick(ev)
                      }}
                      title={`${ev.eventType}: ${ev.title} (${formatEventTimeRange(ev.startTime, ev.endTime)})`}
                      aria-label={`${ev.eventType}: ${ev.title}, ${formatEventTimeRange(ev.startTime, ev.endTime)}`}
                    >
                      <span className={`ae-cal-status-dot tone-${meta.tone}`} aria-hidden="true" />
                      <span className="ae-cal-chip-title">{ev.title}</span>
                    </button>
                  )
                })}

                {overflowCount > 0 && (
                  <button
                    type="button"
                    className="ae-cal-more-btn"
                    onClick={e => {
                      e.stopPropagation()
                      onShowAllDay(cell.dateKey)
                    }}
                  >
                    +{overflowCount} more
                  </button>
                )}
              </div>
              {dayEvents.length === 0 && <span className="ae-cal-mobile-empty">No events</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function WeekView({ weekDays, eventsByDate, selectedDateKey, onSelectDate, onEventClick, onQuickAdd }) {
  return (
    <div className="ae-cal-week-grid">
      {weekDays.map(day => {
        const dayEvents = eventsByDate.get(day.dateKey) || []
        const isSelected = day.dateKey === selectedDateKey
        return (
          <div
            key={day.dateKey}
            className={`ae-cal-week-col ${day.isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}`}
          >
            <div className="ae-cal-week-col-head">
              <button
                type="button"
                className="ae-cal-week-date-btn"
                onClick={() => onSelectDate(day.dateKey)}
                aria-label={`${day.weekdayLong}, ${day.monthShort} ${day.dayNumber}`}
              >
                <span className="ae-cal-week-dayname">{day.weekdayShort}</span>
                <span className={`ae-cal-week-daynum ${day.isToday ? 'today-badge' : ''}`}>
                  {day.dayNumber}
                </span>
              </button>
              <button
                type="button"
                className="ae-cal-cell-add visible"
                onClick={() => onQuickAdd(day.dateKey)}
                aria-label={`Add event on ${day.weekdayLong}, ${day.monthShort} ${day.dayNumber}`}
                title="Add event"
              >
                <Plus size={13} aria-hidden="true" />
              </button>
            </div>

            <div className="ae-cal-week-col-body">
              {dayEvents.length > 0 ? (
                dayEvents.map(ev => {
                  const meta = getEventTypeMeta(ev.eventType)
                  const dur = formatDuration(ev.startTime, ev.endTime)
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      className={`ae-cal-week-card tone-${meta.tone}`}
                      onClick={() => onEventClick(ev)}
                    >
                      <div className="ae-cal-week-card-top">
                        <EventTypeBadge type={ev.eventType} compact />
                        {dur && <span className="ae-cal-dur-text">{dur}</span>}
                      </div>
                      <strong className="ae-cal-week-card-title">{ev.title}</strong>
                      <span className="ae-cal-week-card-time">
                        <Clock3 size={12} aria-hidden="true" />
                        {formatEventTimeRange(ev.startTime, ev.endTime)}
                      </span>
                      {ev.courseTitle && <span className="ae-cal-week-card-course">{ev.courseTitle}</span>}
                    </button>
                  )
                })
              ) : (
                <div className="ae-cal-week-empty">No events</div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function DayView({
  selectedDateKey,
  todayKey,
  events,
  nowIso,
  speakingEventId,
  onSpeak,
  onEventClick,
  onEdit,
  onDelete,
  onQuickAdd
}) {
  return (
    <div className="ae-cal-day-view">
      <div className="ae-cal-day-view-head">
        <div>
          <span className="ae-cal-side-eyebrow">{getRelativeDayLabel(selectedDateKey, todayKey)}</span>
          <h3>{formatFullDate(selectedDateKey)}</h3>
        </div>
        <button type="button" className="outline-btn small-btn" onClick={onQuickAdd}>
          <Plus size={15} aria-hidden="true" /> Add Event on This Day
        </button>
      </div>

      {events.length > 0 ? (
        <div className="ae-cal-day-list">
          {events.map(ev => {
            const meta = getEventTypeMeta(ev.eventType)
            const isPast = ev.endTime < nowIso
            const dur = formatDuration(ev.startTime, ev.endTime)
            return (
              <article key={ev.id} className={`ae-cal-day-card tone-${meta.tone} ${isPast ? 'is-past' : ''}`}>
                <div className="ae-cal-day-card-time">
                  <strong>{formatTime12h(getEventTimePart(ev.startTime))}</strong>
                  <span>{formatTime12h(getEventTimePart(ev.endTime))}</span>
                  {dur && <small>{dur}</small>}
                </div>

                <div className="ae-cal-day-card-body">
                  <div className="ae-cal-day-card-badges">
                    <EventTypeBadge type={ev.eventType} />
                    {ev.isCourseWide && (
                      <span className="ae-cal-meta-pill">
                        <Users size={12} aria-hidden="true" /> Course-wide
                      </span>
                    )}
                    {isPast && <span className="ae-cal-meta-pill past">Past</span>}
                  </div>

                  <h4>
                    <button type="button" className="ae-cal-title-link" onClick={() => onEventClick(ev)}>
                      {ev.title}
                    </button>
                  </h4>

                  {ev.courseTitle && (
                    <div className="ae-cal-course-tag">
                      <BookOpen size={13} aria-hidden="true" />
                      <Link to={`/course/${ev.courseId}`}>{ev.courseTitle}</Link>
                    </div>
                  )}

                  {ev.description && <p className="ae-cal-day-desc">{ev.description}</p>}

                  <div className="ae-cal-day-actions">
                    <button type="button" className="outline-btn small-btn" onClick={() => onEventClick(ev)}>
                      Details
                    </button>
                    <button
                      type="button"
                      className="outline-btn small-btn"
                      onClick={() => onSpeak(ev)}
                      aria-label={speakingEventId === ev.id ? 'Stop reading event' : `Read ${ev.title} aloud`}
                    >
                      {speakingEventId === ev.id ? (
                        <>
                          <Square size={13} aria-hidden="true" /> Stop
                        </>
                      ) : (
                        <>
                          <Volume2 size={13} aria-hidden="true" /> Listen
                        </>
                      )}
                    </button>
                    {ev.canManage && (
                      <>
                        <button type="button" className="outline-btn small-btn" onClick={() => onEdit(ev)}>
                          <Edit3 size={13} aria-hidden="true" /> Edit
                        </button>
                        <button
                          type="button"
                          className="outline-btn small-btn ae-cal-danger-outline"
                          onClick={() => onDelete(ev)}
                        >
                          <Trash2 size={13} aria-hidden="true" /> Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="ae-cal-empty-state">
          <div className="ae-cal-empty-icon">
            <CalendarDays size={26} aria-hidden="true" />
          </div>
          <h4>No events scheduled for {formatShortDate(selectedDateKey)}</h4>
          <p>Create an assignment deadline, quiz, practical lab, lesson session, or personal study reminder.</p>
          <button type="button" className="primary-btn small-btn" onClick={onQuickAdd}>
            <Plus size={15} aria-hidden="true" /> Schedule Event
          </button>
        </div>
      )}
    </div>
  )
}

function ListView({
  upcomingEvents,
  pastEvents,
  todayKey,
  showPastEvents,
  onTogglePast,
  hasActiveFilters,
  onResetFilters,
  onEventClick,
  onEdit,
  onDelete,
  onQuickAdd
}) {
  const renderEventRow = (ev, isPast = false) => {
    const meta = getEventTypeMeta(ev.eventType)
    const evDateKey = getEventDateKey(ev.startTime)
    const d = parseDateKey(evDateKey)
    const dur = formatDuration(ev.startTime, ev.endTime)

    return (
      <article key={ev.id} className={`ae-cal-list-row tone-${meta.tone} ${isPast ? 'is-past' : ''}`}>
        <div className="ae-cal-list-datebox" aria-label={formatFullDate(evDateKey)}>
          <span className="ae-cal-list-month">{d.toLocaleDateString('en-US', { month: 'short' })}</span>
          <strong className="ae-cal-list-day">{d.getDate()}</strong>
          <span className="ae-cal-list-wk">{WEEKDAY_SHORT[d.getDay()]}</span>
        </div>

        <div className="ae-cal-list-body">
          <div className="ae-cal-list-top">
            <EventTypeBadge type={ev.eventType} />
            <span className="ae-cal-list-rel">{getRelativeDayLabel(evDateKey, todayKey)}</span>
            {ev.isCourseWide && (
              <span className="ae-cal-meta-pill">
                <Users size={12} aria-hidden="true" /> Course-wide
              </span>
            )}
            {isPast && <span className="ae-cal-meta-pill past">Past</span>}
          </div>

          <h4>
            <button type="button" className="ae-cal-title-link" onClick={() => onEventClick(ev)}>
              {ev.title}
            </button>
          </h4>

          <div className="ae-cal-list-meta">
            <span>
              <Clock3 size={13} aria-hidden="true" />
              {formatEventTimeRange(ev.startTime, ev.endTime)}
              {dur ? ` (${dur})` : ''}
            </span>
            {ev.courseTitle && (
              <Link to={`/course/${ev.courseId}`} className="ae-cal-list-course-link">
                <BookOpen size={13} aria-hidden="true" />
                {ev.courseTitle}
              </Link>
            )}
          </div>

          {ev.description && <p className="ae-cal-list-desc">{ev.description}</p>}
        </div>

        <div className="ae-cal-list-actions">
          <button type="button" className="outline-btn small-btn" onClick={() => onEventClick(ev)}>
            View
          </button>
          {ev.canManage && (
            <>
              <button
                type="button"
                className="icon-button"
                onClick={() => onEdit(ev)}
                aria-label={`Edit ${ev.title}`}
                title="Edit event"
              >
                <Edit3 size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-button ae-cal-danger-icon"
                onClick={() => onDelete(ev)}
                aria-label={`Delete ${ev.title}`}
                title="Delete event"
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </article>
    )
  }

  const totalCount = upcomingEvents.length + pastEvents.length

  if (totalCount === 0) {
    return (
      <div className="ae-cal-empty-state">
        <div className="ae-cal-empty-icon">
          <CalendarDays size={26} aria-hidden="true" />
        </div>
        <h4>{hasActiveFilters ? 'No events match your current filters' : 'Your learning calendar is empty'}</h4>
        <p>
          {hasActiveFilters
            ? 'Try clearing your search or broadening the event type, course, or date range filters.'
            : 'Add upcoming assignment deadlines, quizzes, practical labs, or study reminders to organize your semester.'}
        </p>
        {hasActiveFilters ? (
          <button type="button" className="outline-btn small-btn" onClick={onResetFilters}>
            <RotateCcw size={14} aria-hidden="true" /> Reset Filters
          </button>
        ) : (
          <button type="button" className="primary-btn small-btn" onClick={onQuickAdd}>
            <Plus size={15} aria-hidden="true" /> Add Your First Event
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="ae-cal-list-view">
      <div className="ae-cal-list-section">
        <div className="ae-cal-list-section-head">
          <h3>Upcoming Events ({upcomingEvents.length})</h3>
        </div>
        {upcomingEvents.length > 0 ? (
          <div className="ae-cal-list-items">{upcomingEvents.map(ev => renderEventRow(ev, false))}</div>
        ) : (
          <div className="ae-cal-inline-empty">
            No upcoming events scheduled.{' '}
            <button type="button" className="ae-cal-inline-link" onClick={onQuickAdd}>
              Add an event
            </button>
          </div>
        )}
      </div>

      {pastEvents.length > 0 && (
        <div className="ae-cal-list-section ae-cal-past-section">
          <button
            type="button"
            className="ae-cal-past-toggle"
            aria-expanded={showPastEvents}
            onClick={onTogglePast}
          >
            <span>Past Events ({pastEvents.length})</span>
            {showPastEvents ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
          </button>
          {showPastEvents && (
            <div className="ae-cal-list-items">{pastEvents.map(ev => renderEventRow(ev, true))}</div>
          )}
        </div>
      )}
    </div>
  )
}

function EventFormModal({ mode, initialEvent, defaultDate, courses, user, onClose, onSaved }) {
  const [title, setTitle] = useState(initialEvent?.title || '')
  const [eventType, setEventType] = useState(initialEvent?.eventType || 'Study Reminder')
  const [date, setDate] = useState(initialEvent ? getEventDateKey(initialEvent.startTime) : defaultDate)
  const [startTime, setStartTime] = useState(initialEvent ? getEventTimePart(initialEvent.startTime) : '09:00')
  const [endTime, setEndTime] = useState(initialEvent ? getEventTimePart(initialEvent.endTime) : '10:00')
  const [courseId, setCourseId] = useState(initialEvent?.courseId ? String(initialEvent.courseId) : '')
  const [description, setDescription] = useState(initialEvent?.description || '')
  const [isCourseWide, setIsCourseWide] = useState(Boolean(initialEvent?.isCourseWide))

  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)

  const titleInputRef = useRef(null)

  useEffect(() => {
    titleInputRef.current?.focus()
    const onKeyDown = e => {
      if (e.key === 'Escape' && !saving) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, saving])

  const validate = () => {
    const errs = {}
    if (!title.trim() || title.trim().length < 2) {
      errs.title = 'Please enter an event title (at least 2 characters).'
    } else if (title.trim().length > 160) {
      errs.title = 'Event title must be 160 characters or fewer.'
    }
    if (!date) {
      errs.date = 'Please select a date.'
    }
    if (!startTime) {
      errs.startTime = 'Please select a start time.'
    }
    if (!endTime) {
      errs.endTime = 'Please select an end time.'
    }
    if (date && startTime && endTime && endTime <= startTime) {
      errs.endTime = 'End time must be after start time.'
    }
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async e => {
    e.preventDefault()
    setSubmitError('')
    if (!validate()) return

    setSaving(true)
    const payload = {
      title: title.trim(),
      eventType,
      description: description.trim(),
      startTime: `${date}T${startTime}`,
      endTime: `${date}T${endTime}`,
      courseId: courseId ? Number(courseId) : null,
      isCourseWide: user?.role === 'admin' ? isCourseWide : false
    }

    try {
      const res =
        mode === 'edit' && initialEvent?.id
          ? await api.put(`/calendar/events/${initialEvent.id}`, payload)
          : await api.post('/calendar/events', payload)
      onSaved(res.data, mode)
    } catch (err) {
      setSubmitError(err.response?.data?.error || 'Could not save event. Please verify the fields and try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="ae-modal-backdrop" role="presentation" onClick={() => !saving && onClose()}>
      <div
        className="ae-modal-dialog ae-cal-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cal-form-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="ae-modal-head">
          <h3 id="cal-form-modal-title">{mode === 'edit' ? 'Edit Calendar Event' : 'Add Calendar Event'}</h3>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close event form"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form className="ae-cal-form" onSubmit={handleSubmit} noValidate>
          {submitError && (
            <div className="form-error" role="alert">
              {submitError}
            </div>
          )}

          <div className="ae-cal-form-group">
            <label htmlFor="cal-event-title">
              Event Title <span className="ae-cal-req" aria-hidden="true">*</span>
            </label>
            <input
              ref={titleInputRef}
              id="cal-event-title"
              type="text"
              required
              maxLength={160}
              placeholder="e.g., Network Security Quiz 2 or Firewall Lab Submission"
              value={title}
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? 'cal-err-title' : undefined}
              onChange={e => {
                setTitle(e.target.value)
                if (fieldErrors.title) setFieldErrors(prev => ({ ...prev, title: '' }))
              }}
            />
            {fieldErrors.title && (
              <span id="cal-err-title" className="ae-cal-field-err" role="alert">
                {fieldErrors.title}
              </span>
            )}
          </div>

          <div className="ae-cal-form-row two-col">
            <div className="ae-cal-form-group">
              <label htmlFor="cal-event-type">Event Type</label>
              <div className="ae-cal-form-type-select">
                <select
                  id="cal-event-type"
                  value={eventType}
                  onChange={e => setEventType(e.target.value)}
                >
                  {CALENDAR_EVENT_TYPES.map(t => (
                    <option key={t.value} value={t.value}>
                      {t.value}
                    </option>
                  ))}
                </select>
                <EventTypeBadge type={eventType} compact />
              </div>
            </div>

            <div className="ae-cal-form-group">
              <label htmlFor="cal-event-course">Associated Course (Optional)</label>
              <select
                id="cal-event-course"
                value={courseId}
                onChange={e => setCourseId(e.target.value)}
              >
                <option value="">None (General Schedule)</option>
                {courses.map(c => (
                  <option key={c.id} value={String(c.id)}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ae-cal-form-row three-col">
            <div className="ae-cal-form-group">
              <label htmlFor="cal-event-date">
                Date <span className="ae-cal-req" aria-hidden="true">*</span>
              </label>
              <input
                id="cal-event-date"
                type="date"
                required
                value={date}
                aria-invalid={Boolean(fieldErrors.date)}
                aria-describedby={fieldErrors.date ? 'cal-err-date' : undefined}
                onChange={e => {
                  setDate(e.target.value)
                  if (fieldErrors.date) setFieldErrors(prev => ({ ...prev, date: '' }))
                }}
              />
              {fieldErrors.date && (
                <span id="cal-err-date" className="ae-cal-field-err" role="alert">
                  {fieldErrors.date}
                </span>
              )}
            </div>

            <div className="ae-cal-form-group">
              <label htmlFor="cal-event-start">
                Start Time <span className="ae-cal-req" aria-hidden="true">*</span>
              </label>
              <input
                id="cal-event-start"
                type="time"
                required
                value={startTime}
                aria-invalid={Boolean(fieldErrors.startTime)}
                aria-describedby={fieldErrors.startTime ? 'cal-err-start' : undefined}
                onChange={e => {
                  setStartTime(e.target.value)
                  if (fieldErrors.startTime || fieldErrors.endTime) {
                    setFieldErrors(prev => ({ ...prev, startTime: '', endTime: '' }))
                  }
                }}
              />
              {fieldErrors.startTime && (
                <span id="cal-err-start" className="ae-cal-field-err" role="alert">
                  {fieldErrors.startTime}
                </span>
              )}
            </div>

            <div className="ae-cal-form-group">
              <label htmlFor="cal-event-end">
                End Time <span className="ae-cal-req" aria-hidden="true">*</span>
              </label>
              <input
                id="cal-event-end"
                type="time"
                required
                value={endTime}
                aria-invalid={Boolean(fieldErrors.endTime)}
                aria-describedby={fieldErrors.endTime ? 'cal-err-end' : undefined}
                onChange={e => {
                  setEndTime(e.target.value)
                  if (fieldErrors.endTime) setFieldErrors(prev => ({ ...prev, endTime: '' }))
                }}
              />
              {fieldErrors.endTime && (
                <span id="cal-err-end" className="ae-cal-field-err" role="alert">
                  {fieldErrors.endTime}
                </span>
              )}
            </div>
          </div>

          <div className="ae-cal-form-group">
            <label htmlFor="cal-event-desc">Description (Optional)</label>
            <textarea
              id="cal-event-desc"
              rows={3}
              maxLength={2000}
              placeholder="Add notes, lab instructions, topics to review, or submission details..."
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>

          {user?.role === 'admin' && (
            <label className="ae-cal-checkbox-row">
              <input
                type="checkbox"
                checked={isCourseWide}
                onChange={e => setIsCourseWide(e.target.checked)}
              />
              <span>
                <strong>Publish to enrolled students</strong>
                <small>
                  {courseId
                    ? 'Students enrolled in the selected course will see this event on their calendar.'
                    : 'All active students will see this general academic event on their calendar.'}
                </small>
              </span>
            </label>
          )}

          <div className="ae-modal-actions">
            <button type="button" className="outline-btn small-btn" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="primary-btn small-btn" disabled={saving}>
              {saving ? 'Saving…' : mode === 'edit' ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function EventDetailModal({ event, user, nowIso, isSpeaking, onSpeak, onClose, onEdit, onDelete }) {
  const closeBtnRef = useRef(null)

  useEffect(() => {
    closeBtnRef.current?.focus()
    const onKeyDown = e => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const evDateKey = getEventDateKey(event.startTime)
  const dur = formatDuration(event.startTime, event.endTime)
  const isPast = event.endTime < nowIso

  return (
    <div className="ae-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="ae-modal-dialog ae-cal-modal ae-cal-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cal-detail-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="ae-modal-head">
          <div className="ae-cal-detail-badges">
            <EventTypeBadge type={event.eventType} />
            {event.isCourseWide && (
              <span className="ae-cal-meta-pill">
                <Users size={12} aria-hidden="true" /> Course-wide
              </span>
            )}
            {isPast && <span className="ae-cal-meta-pill past">Past</span>}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close event details"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <h3 id="cal-detail-title" className="ae-cal-detail-title">
          {event.title}
        </h3>

        <dl className="ae-cal-detail-grid">
          <div className="ae-cal-detail-row">
            <dt>
              <CalendarDays size={15} aria-hidden="true" /> Date
            </dt>
            <dd>{formatFullDate(evDateKey)}</dd>
          </div>

          <div className="ae-cal-detail-row">
            <dt>
              <Clock3 size={15} aria-hidden="true" /> Time
            </dt>
            <dd>
              {formatEventTimeRange(event.startTime, event.endTime)}
              {dur ? ` (${dur})` : ''}
            </dd>
          </div>

          {event.courseTitle && (
            <div className="ae-cal-detail-row">
              <dt>
                <BookOpen size={15} aria-hidden="true" /> Course
              </dt>
              <dd>
                <Link to={`/course/${event.courseId}`} className="ae-cal-detail-course-link" onClick={onClose}>
                  {event.courseTitle} <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </dd>
            </div>
          )}

          {event.creatorName && (
            <div className="ae-cal-detail-row">
              <dt>
                <Users size={15} aria-hidden="true" /> Created by
              </dt>
              <dd>
                {event.creatorName} ({event.creatorRole === 'admin' ? 'Administrator' : event.creatorRole === 'student' ? 'Student' : event.creatorRole})
              </dd>
            </div>
          )}
        </dl>

        <div className="ae-cal-detail-desc-box">
          <h4>Description</h4>
          <p>{event.description || 'No additional description provided for this event.'}</p>
        </div>

        <div className="ae-cal-detail-footer">
          <button type="button" className="outline-btn small-btn" onClick={onSpeak}>
            {isSpeaking ? (
              <>
                <Square size={14} aria-hidden="true" /> Stop Reading
              </>
            ) : (
              <>
                <Volume2 size={14} aria-hidden="true" /> Read Aloud
              </>
            )}
          </button>

          <div className="ae-cal-detail-manage-btns">
            {event.quizId ? (
              <Link
                to={user?.role === 'admin' ? `/quizzes/${event.quizId}/manage` : `/quizzes/${event.quizId}/take`}
                className="primary-btn small-btn"
                onClick={onClose}
              >
                <ClipboardCheck size={14} aria-hidden="true" />{' '}
                {user?.role === 'admin' ? 'Manage Quiz' : 'Open Quiz'}
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            ) : event.canManage ? (
              <>
                <button type="button" className="outline-btn small-btn" onClick={onEdit}>
                  <Edit3 size={14} aria-hidden="true" /> Edit
                </button>
                <button type="button" className="ae-danger-btn small-btn" onClick={onDelete}>
                  <Trash2 size={14} aria-hidden="true" /> Delete
                </button>
              </>
            ) : (
              <span className="ae-cal-readonly-note">Managed by course instructor</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function DeleteConfirmModal({ event, busy, onCancel, onConfirm }) {
  useEffect(() => {
    const onKeyDown = e => {
      if (e.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [busy, onCancel])

  return (
    <div className="ae-modal-backdrop" role="presentation" onClick={onCancel}>
      <div
        className="ae-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cal-delete-title"
        aria-describedby="cal-delete-desc"
        onClick={e => e.stopPropagation()}
      >
        <div className="ae-modal-head">
          <h3 id="cal-delete-title">Delete Calendar Event</h3>
          <button
            type="button"
            className="icon-button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation dialog"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p id="cal-delete-desc" className="ae-modal-body">
          Are you sure you want to permanently delete <strong>"{event.title}"</strong> scheduled for{' '}
          {formatShortDate(getEventDateKey(event.startTime))}? This action cannot be undone.
        </p>
        <div className="ae-modal-actions">
          <button type="button" className="outline-btn small-btn" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="ae-danger-btn small-btn" onClick={onConfirm} disabled={busy}>
            {busy ? 'Deleting…' : 'Delete Event'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default CalendarPage
