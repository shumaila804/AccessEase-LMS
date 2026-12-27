import React, { useEffect, useMemo, useState } from 'react'
import { BarChart3, Download, FileClock, FileSpreadsheet, Printer, Users } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import api from './api'

const REPORT_TYPES = [
  { id: 'student-progress', label: 'Student progress', description: 'Enrollment and lesson completion by student', icon: Users },
  { id: 'course-performance', label: 'Course performance', description: 'Enrollment and completion by course', icon: BarChart3 },
  { id: 'accessibility-usage', label: 'Accessibility usage', description: 'Aggregated accessibility feature usage', icon: FileSpreadsheet },
  { id: 'activity-log', label: 'Activity log', description: 'Recent enrollments and lesson completions', icon: FileClock }
]

const RANGE_OPTIONS = [
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '365d', label: 'Last 12 months' },
  { value: 'all', label: 'All time' }
]

const REPORT_COLUMNS = {
  'student-progress': [
    ['name', 'Student'], ['email', 'Email'], ['course', 'Course'], ['enrollments', 'Enrollments'],
    ['completedLessons', 'Lessons complete'], ['totalLessons', 'Total lessons'], ['progress', 'Progress'], ['status', 'Status']
  ],
  'course-performance': [
    ['course', 'Course'], ['category', 'Category'], ['status', 'Status'], ['students', 'Students'],
    ['modules', 'Modules'], ['lessons', 'Lessons'], ['completion', 'Average completion']
  ],
  'accessibility-usage': [
    ['feature', 'Accessibility feature'], ['users', 'Students using feature'], ['percentage', 'Active student usage']
  ],
  'activity-log': [
    ['name', 'Student'], ['email', 'Email'], ['activity', 'Activity'], ['course', 'Course'], ['timestamp', 'Date']
  ]
}

function AdminReports() {
  const [searchParams] = useSearchParams()
  const initialType = REPORT_TYPES.some(report => report.id === searchParams.get('type'))
    ? searchParams.get('type') : REPORT_TYPES[0].id
  const initialRange = RANGE_OPTIONS.some(option => option.value === searchParams.get('range'))
    ? searchParams.get('range') : '30d'
  const [type, setType] = useState(initialType)
  const [filters, setFilters] = useState({ range: initialRange, courseId: '', status: 'all' })
  const [applied, setApplied] = useState({ type: initialType, filters: { range: initialRange, courseId: '', status: 'all' } })
  const [courses, setCourses] = useState([])
  const [data, setData] = useState(null)
  const [loadingCourses, setLoadingCourses] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [exportError, setExportError] = useState('')
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/admin/courses')
      .then(response => {
        if (!Array.isArray(response.data)) throw new Error('Unexpected course response')
        if (active) setCourses(response.data.map(course => ({ id: course.id, title: course.title })))
      })
      .catch(() => {
        if (active) setError('Course filters could not be loaded. Please try again.')
      })
      .finally(() => {
        if (active) setLoadingCourses(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (loadingCourses || error) return undefined
    let active = true
    setLoading(true)
    setError('')
    api.get('/admin/reports', {
      params: { type: applied.type, ...applied.filters }
    })
      .then(response => {
        if (!Array.isArray(response.data?.rows) || !Array.isArray(response.data?.summary)) {
          throw new Error('Unexpected report response')
        }
        if (active) setData(response.data)
      })
      .catch(() => {
        if (active) {
          setData(null)
          setError('The report could not be generated. Please check your filters and try again.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [applied, loadingCourses])

  const columns = useMemo(() => REPORT_COLUMNS[applied.type], [applied.type])
  const statusOptions = type === 'course-performance'
    ? [['all', 'All statuses'], ['Published', 'Published courses'], ['Draft', 'Draft courses']]
    : type === 'accessibility-usage'
      ? [['all', 'Active students'], ['suspended', 'Suspended students']]
      : [['all', 'All statuses'], ['active', 'Active students'], ['suspended', 'Suspended students']]

  const exportCsv = async () => {
    setExporting(true)
    setExportError('')
    try {
      const response = await api.get('/admin/reports/export', {
        params: { format: 'csv', type: applied.type, ...applied.filters },
        responseType: 'blob'
      })
      const url = URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `accessease-${applied.type}.csv`
      document.body.append(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch {
      setExportError('CSV export failed. Please try again.')
    } finally {
      setExporting(false)
    }
  }

  const formatCell = (key, value) => {
    if (value === null || value === undefined || value === '') return '—'
    if (key === 'timestamp') return new Date(String(value).replace(' ', 'T') + (String(value).includes('Z') ? '' : 'Z')).toLocaleString()
    if (key === 'progress' || key === 'completion' || key === 'percentage') return `${value}%`
    return value
  }

  return (
    <div className="simple-page admin-analytics-page admin-reports-page">
      <header className="simple-heading admin-reports-header">
        <div>
          <h1>Reports</h1>
          <p>Explore student progress, course outcomes, accessibility usage, and activity.</p>
        </div>
        <div className="admin-dashboard-header-actions">
          <button type="button" className="simple-secondary" onClick={exportCsv} disabled={exporting || loading}>
            <Download size={16} aria-hidden="true" /> {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
          <button type="button" className="simple-secondary" onClick={() => window.print()} aria-label="Print or save this report as PDF">
            <Printer size={16} aria-hidden="true" /> Export PDF
          </button>
        </div>
      </header>

      <section className="admin-report-types" aria-label="Choose a report type">
        {REPORT_TYPES.map(({ id, label, description, icon: Icon }) => (
          <button
            type="button"
            key={id}
            className={`admin-report-type-card ${type === id ? 'is-selected' : ''}`}
            aria-pressed={type === id}
            onClick={() => {
              const nextStatusOptions = id === 'course-performance'
                ? ['all', 'Published', 'Draft']
                : id === 'accessibility-usage'
                  ? ['all', 'suspended']
                  : ['all', 'active', 'suspended']
              const nextFilters = { ...filters, status: nextStatusOptions.includes(filters.status) ? filters.status : 'all' }
              setType(id)
              setFilters(nextFilters)
              setApplied({ type: id, filters: nextFilters })
            }}
          >
            <Icon size={20} aria-hidden="true" />
            <strong>{label}</strong>
            <span>{description}</span>
          </button>
        ))}
      </section>

      <form className="admin-panel admin-report-filters" onSubmit={event => {
        event.preventDefault()
        setApplied({ type, filters })
      }}>
        <h2>Filters</h2>
        <div className="admin-report-filter-fields">
          <label>
            Date range
            <select value={filters.range} onChange={event => setFilters(current => ({ ...current, range: event.target.value }))}>
              {RANGE_OPTIONS.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label>
            Course
            <select value={filters.courseId} onChange={event => setFilters(current => ({ ...current, courseId: event.target.value }))}>
              <option value="">All courses</option>
              {courses.map(course => <option value={course.id} key={course.id}>{course.title}</option>)}
            </select>
          </label>
          <label>
            Status
            <select value={filters.status} onChange={event => setFilters(current => ({ ...current, status: event.target.value }))}>
              {statusOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <button type="submit" className="simple-primary" disabled={loading || loadingCourses}>
            {loading ? 'Generating…' : 'Generate report'}
          </button>
        </div>
      </form>

      {exportError && <p role="alert" className="admin-inline-error">{exportError}</p>}
      {error && <div className="admin-report-message is-error" role="alert">{error}</div>}
      {loading && <div className="admin-report-message" role="status">Loading report…</div>}
      {!loading && !error && data && (
        <>
          <section className="admin-report-summary" aria-label="Report summary">
            {data.summary.slice(0, 3).map((summary, index) => (
              <article className="admin-report-summary-card" key={`${summary.label}-${index}`}>
                <span>{summary.label}</span>
                <strong>{summary.value}</strong>
              </article>
            ))}
          </section>
          <section aria-labelledby="admin-report-results-title">
            <div className="admin-section-heading">
              <h2 id="admin-report-results-title">{REPORT_TYPES.find(report => report.id === applied.type)?.label} results</h2>
              <span>{data.rows.length} {data.rows.length === 1 ? 'row' : 'rows'}</span>
            </div>
            {data.rows.length ? (
              <div className="simple-table-wrap admin-report-table-wrap" role="region" aria-label="Report results. Scroll horizontally to view all columns." tabIndex="0">
                <table className="simple-table admin-report-table">
                  <caption>{REPORT_TYPES.find(report => report.id === applied.type)?.label} report results</caption>
                  <thead><tr>{columns.map(([, label]) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
                  <tbody>
                    {data.rows.map((row, rowIndex) => (
                      <tr key={row.id ?? `${row.name || row.feature}-${row.course || row.timestamp || rowIndex}`}>
                        {columns.map(([key]) => <td key={key}>{formatCell(key, row[key])}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className="admin-report-message">No results match these filters. Try a wider date range or a different course/status.</div>}
          </section>
          <p className="admin-privacy-note">Accessibility reports contain aggregate feature counts only, never individual preference settings.</p>
        </>
      )}
    </div>
  )
}

export default AdminReports
