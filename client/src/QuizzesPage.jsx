import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Edit3,
  Eye,
  FileCheck2,
  Filter,
  HelpCircle,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle
} from 'lucide-react'
import api from './api'
import './quizzes.css'

export function formatQuizDateTime(iso) {
  if (!iso) return 'No deadline'
  const clean = String(iso).includes('T') ? String(iso) : String(iso).replace(' ', 'T')
  const d = new Date(clean)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

export function formatDurationSecs(totalSeconds) {
  const secs = Math.max(0, Number(totalSeconds) || 0)
  if (secs === 0) return '—'
  const mins = Math.floor(secs / 60)
  const rem = secs % 60
  if (mins === 0) return `${rem}s`
  return rem === 0 ? `${mins}m` : `${mins}m ${rem}s`
}

export function QuizStatusPill({ status }) {
  const map = {
    available: { label: 'Available', tone: 'available', icon: CheckCircle2 },
    in_progress: { label: 'In Progress', tone: 'progress', icon: Clock3 },
    upcoming: { label: 'Upcoming', tone: 'upcoming', icon: CalendarDays },
    completed: { label: 'Completed', tone: 'completed', icon: Award },
    pending_review: { label: 'Pending Review', tone: 'review', icon: HelpCircle },
    closed: { label: 'Closed', tone: 'closed', icon: XCircle },
    Published: { label: 'Published', tone: 'available', icon: CheckCircle2 },
    Draft: { label: 'Draft', tone: 'closed', icon: Edit3 },
    graded: { label: 'Graded', tone: 'completed', icon: CheckCircle2 }
  }
  const meta = map[status] || { label: String(status || 'Unknown'), tone: 'closed', icon: HelpCircle }
  const Icon = meta.icon
  return (
    <span className={`ae-quiz-pill tone-${meta.tone}`}>
      <Icon size={12} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  )
}

export function DifficultyPill({ difficulty = 'Intermediate' }) {
  const key = String(difficulty || 'Intermediate').toLowerCase()
  return <span className={`ae-quiz-diff diff-${key}`}>{difficulty}</span>
}

export function QuizzesPage({ user, notify }) {
  const isAdmin = user?.role === 'admin'
  const [adminTab, setAdminTab] = useState(isAdmin ? 'overview' : 'student')
  const [courses, setCourses] = useState([])

  // Student quiz list state
  const [studentQuizzes, setStudentQuizzes] = useState([])
  const [studentTab, setStudentTab] = useState('all')
  const [search, setSearch] = useState('')
  const [courseFilter, setCourseFilter] = useState('all')
  const [diffFilter, setDiffFilter] = useState('all')

  // Admin state
  const [overview, setOverview] = useState(null)
  const [adminQuizzes, setAdminQuizzes] = useState([])
  const [attempts, setAttempts] = useState([])
  const [attemptQuizFilter, setAttemptQuizFilter] = useState('all')
  const [attemptReviewOnly, setAttemptReviewOnly] = useState(false)
  const [attemptSearch, setAttemptSearch] = useState('')

  // Create modal & Delete confirmation
  const [createOpen, setCreateOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const loadData = useCallback(async () => {
    setError('')
    try {
      const courseRes = await api.get(isAdmin ? '/admin/courses' : '/courses')
      setCourses(Array.isArray(courseRes.data) ? courseRes.data : [])

      if (isAdmin) {
        const [ovRes, aqRes, attRes, sqRes] = await Promise.all([
          api.get('/admin/assessments/overview'),
          api.get('/admin/quizzes'),
          api.get('/admin/attempts'),
          api.get('/quizzes')
        ])
        setOverview(ovRes.data)
        setAdminQuizzes(Array.isArray(aqRes.data) ? aqRes.data : [])
        setAttempts(Array.isArray(attRes.data) ? attRes.data : [])
        setStudentQuizzes(Array.isArray(sqRes.data) ? sqRes.data : [])
      } else {
        const sqRes = await api.get('/quizzes')
        setStudentQuizzes(Array.isArray(sqRes.data) ? sqRes.data : [])
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load quizzes and assessments. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [isAdmin])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filteredStudentQuizzes = useMemo(() => {
    return studentQuizzes.filter(q => {
      if (studentTab === 'available' && !(q.studentStatus === 'available' || q.studentStatus === 'in_progress')) return false
      if (studentTab === 'upcoming' && q.availability !== 'upcoming') return false
      if (studentTab === 'completed' && !(q.studentStatus === 'completed' || q.studentStatus === 'pending_review')) return false
      if (courseFilter !== 'all' && String(q.courseId) !== courseFilter) return false
      if (diffFilter !== 'all' && q.difficulty !== diffFilter) return false
      if (search.trim()) {
        const term = search.trim().toLowerCase()
        const hay = `${q.title} ${q.description} ${q.courseTitle} ${q.moduleTitle || ''}`.toLowerCase()
        if (!hay.includes(term)) return false
      }
      return true
    })
  }, [studentQuizzes, studentTab, courseFilter, diffFilter, search])

  const studentCounts = useMemo(() => {
    let available = 0
    let upcoming = 0
    let completed = 0
    for (const q of studentQuizzes) {
      if (q.studentStatus === 'available' || q.studentStatus === 'in_progress') available++
      if (q.availability === 'upcoming') upcoming++
      if (q.studentStatus === 'completed' || q.studentStatus === 'pending_review') completed++
    }
    return { all: studentQuizzes.length, available, upcoming, completed }
  }, [studentQuizzes])

  const filteredAdminQuizzes = useMemo(() => {
    return adminQuizzes.filter(q => {
      if (courseFilter !== 'all' && String(q.courseId) !== courseFilter) return false
      if (diffFilter !== 'all' && q.difficulty !== diffFilter) return false
      if (search.trim()) {
        const term = search.trim().toLowerCase()
        const hay = `${q.title} ${q.courseTitle} ${q.moduleTitle || ''}`.toLowerCase()
        if (!hay.includes(term)) return false
      }
      return true
    })
  }, [adminQuizzes, courseFilter, diffFilter, search])

  const filteredAttempts = useMemo(() => {
    return attempts.filter(a => {
      if (attemptQuizFilter !== 'all' && String(a.quizId) !== attemptQuizFilter) return false
      if (attemptReviewOnly && !a.requiresReview) return false
      if (attemptSearch.trim()) {
        const term = attemptSearch.trim().toLowerCase()
        const hay = `${a.studentName} ${a.studentEmail} ${a.quizTitle} ${a.courseTitle}`.toLowerCase()
        if (!hay.includes(term)) return false
      }
      return true
    })
  }, [attempts, attemptQuizFilter, attemptReviewOnly, attemptSearch])

  const handleTogglePublish = async quiz => {
    const nextStatus = quiz.status === 'Published' ? 'Draft' : 'Published'
    try {
      await api.patch(`/admin/quizzes/${quiz.id}/status`, { status: nextStatus })
      notify?.(nextStatus === 'Published' ? `"${quiz.title}" published` : `"${quiz.title}" moved to Draft`)
      loadData()
    } catch (err) {
      notify?.(err.response?.data?.error || 'Could not update quiz status')
    }
  }

  const handleReleaseResults = async quiz => {
    try {
      const { data } = await api.post(`/admin/quizzes/${quiz.id}/release-results`)
      notify?.(
        data.releasedCount > 0
          ? `Released results for ${data.releasedCount} student attempt(s)`
          : 'All submitted results are already released'
      )
      loadData()
    } catch (err) {
      notify?.(err.response?.data?.error || 'Could not release results')
    }
  }

  const confirmDeleteQuiz = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.delete(`/admin/quizzes/${deleteTarget.id}`)
      notify?.(`Deleted quiz "${deleteTarget.title}"`)
      setDeleteTarget(null)
      loadData()
    } catch (err) {
      notify?.(err.response?.data?.error || 'Could not delete quiz')
    } finally {
      setDeleting(false)
    }
  }

  const hasFilters = Boolean(search.trim()) || courseFilter !== 'all' || diffFilter !== 'all'

  return (
    <div className="ae-quiz-page">
      {/* Page Header */}
      <header className="ae-quiz-page-head">
        <div>
          <h1>Quizzes &amp; Assessments</h1>
          <p>
            {isAdmin
              ? 'Create, configure, publish, and grade Cyber Security quizzes across your courses.'
              : 'Complete course assessments, track attempt availability, and review your graded feedback.'}
          </p>
        </div>
        {isAdmin && (
          <button type="button" className="primary-btn ae-quiz-create-btn" onClick={() => setCreateOpen(true)}>
            <Plus size={17} aria-hidden="true" />
            <span>Create quiz</span>
          </button>
        )}
      </header>

      {/* Admin Mode Navigation Tabs */}
      {isAdmin && (
        <div className="ae-quiz-admin-tabs" role="tablist" aria-label="Assessment management views">
          {[
            { id: 'overview', label: 'Assessment Dashboard', icon: BarChart3 },
            { id: 'manage', label: `Manage Quizzes (${adminQuizzes.length})`, icon: ClipboardCheck },
            {
              id: 'attempts',
              label: `Attempts & Grading (${attempts.length})`,
              icon: FileCheck2,
              badge: overview?.stats?.pendingReviewCount || 0
            },
            { id: 'student', label: 'Student View', icon: Eye }
          ].map(tab => {
            const Icon = tab.icon
            const active = adminTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`ae-quiz-tab-btn ${active ? 'active' : ''}`}
                onClick={() => setAdminTab(tab.id)}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.badge > 0 && <span className="ae-quiz-tab-badge">{tab.badge}</span>}
              </button>
            )
          })}
        </div>
      )}

      {error && (
        <div className="page-error" role="alert">
          <div>
            <AlertCircle size={20} aria-hidden="true" />
          </div>
          <p>{error}</p>
          <button type="button" className="outline-btn small-btn" onClick={loadData}>
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div className="ae-quiz-loading" role="status" aria-busy="true">
          <div className="spinner" />
          <span>Loading quizzes and assessments…</span>
        </div>
      ) : isAdmin && adminTab === 'overview' ? (
        <AdminAssessmentOverview
          overview={overview}
          onGoManage={() => setAdminTab('manage')}
          onGoAttempts={reviewOnly => {
            setAttemptReviewOnly(Boolean(reviewOnly))
            setAdminTab('attempts')
          }}
        />
      ) : isAdmin && adminTab === 'manage' ? (
        <section className="ae-quiz-section" aria-label="Manage quizzes">
          <div className="ae-quiz-filter-bar">
            <div className="ae-quiz-search-box">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search quizzes"
                placeholder="Search quizzes by title or course..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <div className="ae-quiz-filter-selects">
              <select
                aria-label="Filter quizzes by course"
                value={courseFilter}
                onChange={e => setCourseFilter(e.target.value)}
              >
                <option value="all">All Courses</option>
                {courses.map(c => (
                  <option key={c.id} value={String(c.id)}>
                    {c.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter quizzes by difficulty"
                value={diffFilter}
                onChange={e => setDiffFilter(e.target.value)}
              >
                <option value="all">All Difficulties</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
              {hasFilters && (
                <button
                  type="button"
                  className="outline-btn small-btn"
                  onClick={() => {
                    setSearch('')
                    setCourseFilter('all')
                    setDiffFilter('all')
                  }}
                >
                  <RotateCcw size={14} aria-hidden="true" /> Reset
                </button>
              )}
            </div>
          </div>

          {filteredAdminQuizzes.length > 0 ? (
            <div className="ae-quiz-admin-list">
              {filteredAdminQuizzes.map(quiz => (
                <article key={quiz.id} className="ae-quiz-admin-card">
                  <div className="ae-quiz-admin-main">
                    <div className="ae-quiz-card-badges">
                      <QuizStatusPill status={quiz.status} />
                      <DifficultyPill difficulty={quiz.difficulty} />
                      <span className="ae-quiz-course-chip">
                        <BookOpen size={12} aria-hidden="true" />
                        {quiz.courseTitle}
                        {quiz.moduleNumber ? ` · Module ${quiz.moduleNumber}` : ''}
                      </span>
                    </div>
                    <h3>{quiz.title}</h3>
                    {quiz.description && <p className="ae-quiz-desc">{quiz.description}</p>}
                    <div className="ae-quiz-meta-strip">
                      <span>
                        <HelpCircle size={13} aria-hidden="true" /> {quiz.questionCount}{' '}
                        {quiz.questionCount === 1 ? 'Question' : 'Questions'}
                      </span>
                      <span>
                        <Award size={13} aria-hidden="true" /> {quiz.totalMarks} Marks ({quiz.passingPercentage}% pass)
                      </span>
                      <span>
                        <Clock3 size={13} aria-hidden="true" />{' '}
                        {quiz.durationMinutes ? `${quiz.durationMinutes} min` : 'Untimed'}
                      </span>
                      <span>
                        <CalendarDays size={13} aria-hidden="true" /> {formatQuizDateTime(quiz.dueDate)}
                      </span>
                      <span>
                        <Users size={13} aria-hidden="true" /> {quiz.attemptCount}{' '}
                        {quiz.attemptCount === 1 ? 'Attempt' : 'Attempts'}
                        {quiz.pendingReviewCount > 0 ? ` (${quiz.pendingReviewCount} to review)` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="ae-quiz-admin-actions">
                    <Link to={`/quizzes/${quiz.id}/manage`} className="primary-btn small-btn">
                      <Edit3 size={14} aria-hidden="true" /> Questions &amp; Settings
                    </Link>
                    <button
                      type="button"
                      className="outline-btn small-btn"
                      onClick={() => handleTogglePublish(quiz)}
                    >
                      {quiz.status === 'Published' ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      className="outline-btn small-btn"
                      onClick={() => {
                        setAttemptQuizFilter(String(quiz.id))
                        setAttemptReviewOnly(false)
                        setAdminTab('attempts')
                      }}
                    >
                      Attempts ({quiz.attemptCount})
                    </button>
                    {quiz.resultRelease === 'manual' && quiz.attemptCount > 0 && (
                      <button
                        type="button"
                        className="outline-btn small-btn"
                        onClick={() => handleReleaseResults(quiz)}
                      >
                        <Send size={13} aria-hidden="true" /> Release Results
                      </button>
                    )}
                    <button
                      type="button"
                      className="outline-btn small-btn ae-quiz-danger-outline"
                      onClick={() => setDeleteTarget(quiz)}
                    >
                      <Trash2 size={14} aria-hidden="true" /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="ae-quiz-empty">
              <div className="ae-quiz-empty-icon">
                <ClipboardCheck size={26} aria-hidden="true" />
              </div>
              <h3>{hasFilters ? 'No quizzes match your filters' : 'No quizzes created yet'}</h3>
              <p>
                {hasFilters
                  ? 'Clear your search or select another course to view existing quizzes.'
                  : 'Create your first Cyber Security quiz with MCQs, True/False, Multiple Select, and Short Answer questions.'}
              </p>
              <button type="button" className="primary-btn small-btn" onClick={() => setCreateOpen(true)}>
                <Plus size={15} aria-hidden="true" /> Create First Quiz
              </button>
            </div>
          )}
        </section>
      ) : isAdmin && adminTab === 'attempts' ? (
        <section className="ae-quiz-section" aria-label="Student quiz attempts">
          <div className="ae-quiz-filter-bar">
            <div className="ae-quiz-search-box">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search student attempts"
                placeholder="Search by student, email, quiz, or course..."
                value={attemptSearch}
                onChange={e => setAttemptSearch(e.target.value)}
              />
            </div>
            <div className="ae-quiz-filter-selects">
              <select
                aria-label="Filter attempts by quiz"
                value={attemptQuizFilter}
                onChange={e => setAttemptQuizFilter(e.target.value)}
              >
                <option value="all">All Quizzes</option>
                {adminQuizzes.map(q => (
                  <option key={q.id} value={String(q.id)}>
                    {q.title}
                  </option>
                ))}
              </select>
              <label className="ae-quiz-check-pill">
                <input
                  type="checkbox"
                  checked={attemptReviewOnly}
                  onChange={e => setAttemptReviewOnly(e.target.checked)}
                />
                <span>Needs Manual Review Only</span>
              </label>
            </div>
          </div>

          {filteredAttempts.length > 0 ? (
            <div className="ae-quiz-table-wrap">
              <table className="ae-quiz-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Quiz &amp; Course</th>
                    <th>Attempt</th>
                    <th>Score</th>
                    <th>Status</th>
                    <th>Submitted</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAttempts.map(att => (
                    <tr key={att.id}>
                      <td>
                        <strong>{att.studentName}</strong>
                        <small className="ae-quiz-cell-sub">{att.studentEmail}</small>
                      </td>
                      <td>
                        <strong>{att.quizTitle}</strong>
                        <small className="ae-quiz-cell-sub">{att.courseTitle}</small>
                      </td>
                      <td>#{att.attemptNumber}</td>
                      <td>
                        <strong>
                          {att.obtainedMarks} / {att.totalMarks}
                        </strong>
                        <small className="ae-quiz-cell-sub">{att.percentage}%</small>
                      </td>
                      <td>
                        {att.requiresReview ? (
                          <QuizStatusPill status="pending_review" />
                        ) : att.passed === true ? (
                          <span className="ae-quiz-pill tone-available">
                            <CheckCircle2 size={12} aria-hidden="true" /> Passed
                          </span>
                        ) : (
                          <span className="ae-quiz-pill tone-fail">
                            <XCircle size={12} aria-hidden="true" /> Not Passed
                          </span>
                        )}
                      </td>
                      <td>
                        <span>{formatQuizDateTime(att.submittedAt)}</span>
                        <small className="ae-quiz-cell-sub">{formatDurationSecs(att.durationSeconds)}</small>
                      </td>
                      <td>
                        <Link to={`/quiz-attempts/${att.id}/grade`} className="outline-btn small-btn">
                          {att.requiresReview ? 'Grade Now' : 'Review'}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="ae-quiz-empty">
              <div className="ae-quiz-empty-icon">
                <FileCheck2 size={26} aria-hidden="true" />
              </div>
              <h3>No student quiz attempts found</h3>
              <p>
                {attemptReviewOnly || attemptQuizFilter !== 'all' || attemptSearch.trim()
                  ? 'Adjust your filters to view other submitted quiz attempts.'
                  : 'Submitted student quiz attempts and short-answer reviews will appear here.'}
              </p>
            </div>
          )}
        </section>
      ) : (
        /* Student View (also accessible by Admin as Student Preview) */
        <section className="ae-quiz-section" aria-label="Student quizzes and assessments">
          <div className="ae-quiz-kpi-row">
            <div className="ae-quiz-kpi-card">
              <span className="ae-quiz-kpi-icon tone-indigo">
                <ClipboardCheck size={19} aria-hidden="true" />
              </span>
              <div>
                <strong>{studentCounts.available}</strong>
                <span>Available Now</span>
              </div>
            </div>
            <div className="ae-quiz-kpi-card">
              <span className="ae-quiz-kpi-icon tone-sky">
                <CalendarDays size={19} aria-hidden="true" />
              </span>
              <div>
                <strong>{studentCounts.upcoming}</strong>
                <span>Upcoming</span>
              </div>
            </div>
            <div className="ae-quiz-kpi-card">
              <span className="ae-quiz-kpi-icon tone-green">
                <Award size={19} aria-hidden="true" />
              </span>
              <div>
                <strong>{studentCounts.completed}</strong>
                <span>Completed / Submitted</span>
              </div>
            </div>
          </div>

          <div className="ae-quiz-filter-bar">
            <div className="ae-inline-pills" role="tablist" aria-label="Filter quizzes by status">
              {[
                { id: 'all', label: `All (${studentCounts.all})` },
                { id: 'available', label: `Available (${studentCounts.available})` },
                { id: 'upcoming', label: `Upcoming (${studentCounts.upcoming})` },
                { id: 'completed', label: `Completed (${studentCounts.completed})` }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={studentTab === tab.id}
                  className={`ae-inline-pill ${studentTab === tab.id ? 'active' : ''}`}
                  onClick={() => setStudentTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="ae-quiz-filter-selects">
              <div className="ae-quiz-search-box compact">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Search quizzes"
                  placeholder="Search quizzes..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
              <select
                aria-label="Filter by course"
                value={courseFilter}
                onChange={e => setCourseFilter(e.target.value)}
              >
                <option value="all">All Courses</option>
                {courses.map(c => (
                  <option key={c.id} value={String(c.id)}>
                    {c.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by difficulty"
                value={diffFilter}
                onChange={e => setDiffFilter(e.target.value)}
              >
                <option value="all">All Difficulties</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          {filteredStudentQuizzes.length > 0 ? (
            <div className="ae-quiz-grid">
              {filteredStudentQuizzes.map(quiz => {
                const attemptLabel =
                  quiz.maxAttempts === 0
                    ? `${quiz.attemptsUsed} used (Unlimited)`
                    : `${quiz.attemptsUsed} / ${quiz.maxAttempts} attempts`

                return (
                  <article key={quiz.id} className="ae-quiz-card">
                    <div className="ae-quiz-card-top">
                      <span className="ae-quiz-course-chip">
                        <BookOpen size={12} aria-hidden="true" />
                        {quiz.courseTitle}
                      </span>
                      <div className="ae-quiz-card-badges">
                        <QuizStatusPill status={quiz.studentStatus} />
                        <DifficultyPill difficulty={quiz.difficulty} />
                      </div>
                    </div>

                    <h3 className="ae-quiz-card-title">{quiz.title}</h3>
                    {quiz.moduleTitle && <div className="ae-quiz-module-label">{quiz.moduleTitle}</div>}
                    {quiz.description && <p className="ae-quiz-desc">{quiz.description}</p>}

                    <dl className="ae-quiz-specs">
                      <div>
                        <dt>Questions</dt>
                        <dd>{quiz.questionCount}</dd>
                      </div>
                      <div>
                        <dt>Total Marks</dt>
                        <dd>{quiz.totalMarks}</dd>
                      </div>
                      <div>
                        <dt>Passing Score</dt>
                        <dd>{quiz.passingPercentage}%</dd>
                      </div>
                      <div>
                        <dt>Time Limit</dt>
                        <dd>{quiz.durationMinutes ? `${quiz.durationMinutes} min` : 'Untimed'}</dd>
                      </div>
                      <div>
                        <dt>Attempts</dt>
                        <dd>{attemptLabel}</dd>
                      </div>
                      <div>
                        <dt>Due Date</dt>
                        <dd>{formatQuizDateTime(quiz.dueDate)}</dd>
                      </div>
                    </dl>

                    {quiz.bestScore && (
                      <div className={`ae-quiz-score-banner ${quiz.bestScore.passed === true ? 'pass' : quiz.bestScore.passed === false ? 'fail' : ''}`}>
                        <span>
                          Best Score: <strong>{quiz.bestScore.obtainedMarks} / {quiz.bestScore.totalMarks}</strong> ({quiz.bestScore.percentage}%)
                        </span>
                        {quiz.bestScore.passed !== null && (
                          <b>{quiz.bestScore.passed ? 'Passed' : 'Not Passed'}</b>
                        )}
                      </div>
                    )}

                    <div className="ae-quiz-card-actions">
                      {quiz.activeAttemptId ? (
                        <button
                          type="button"
                          className="primary-btn small-btn"
                          onClick={() => navigate(`/quizzes/${quiz.id}/take`)}
                        >
                          <Play size={14} aria-hidden="true" /> Resume Quiz
                        </button>
                      ) : quiz.canStart ? (
                        <button
                          type="button"
                          className="primary-btn small-btn"
                          onClick={() => navigate(`/quizzes/${quiz.id}/take`)}
                        >
                          <Play size={14} aria-hidden="true" />{' '}
                          {quiz.attemptsUsed > 0 ? 'Retake Quiz' : 'Start Quiz'}
                        </button>
                      ) : (
                        <button type="button" className="outline-btn small-btn" disabled>
                          {quiz.availability === 'upcoming'
                            ? 'Opens Soon'
                            : quiz.availability === 'closed'
                            ? 'Deadline Passed'
                            : 'Attempts Exhausted'}
                        </button>
                      )}

                      {quiz.latestAttemptId && (
                        <Link to={`/quiz-attempts/${quiz.latestAttemptId}/results`} className="outline-btn small-btn">
                          View Results <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="ae-quiz-empty">
              <div className="ae-quiz-empty-icon">
                <ClipboardCheck size={26} aria-hidden="true" />
              </div>
              <h3>{hasFilters || studentTab !== 'all' ? 'No matching assessments' : 'No published quizzes yet'}</h3>
              <p>
                {hasFilters || studentTab !== 'all'
                  ? 'Try switching tabs or resetting your course and difficulty filters.'
                  : 'When your instructors publish quizzes for your enrolled courses, they will appear here automatically.'}
              </p>
              {(hasFilters || studentTab !== 'all') && (
                <button
                  type="button"
                  className="outline-btn small-btn"
                  onClick={() => {
                    setStudentTab('all')
                    setSearch('')
                    setCourseFilter('all')
                    setDiffFilter('all')
                  }}
                >
                  <RotateCcw size={14} aria-hidden="true" /> Show All
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Create Quiz Modal */}
      {createOpen && (
        <CreateQuizModal
          courses={courses}
          onClose={() => setCreateOpen(false)}
          onCreated={created => {
            setCreateOpen(false)
            notify?.(`Created quiz "${created.title}". Now add questions to publish.`)
            navigate(`/quizzes/${created.id}/manage`)
          }}
        />
      )}

      {/* Delete Quiz Confirmation Modal */}
      {deleteTarget && (
        <div className="ae-modal-backdrop" role="presentation" onClick={() => !deleting && setDeleteTarget(null)}>
          <div
            className="ae-modal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="del-quiz-title"
            aria-describedby="del-quiz-desc"
            onClick={e => e.stopPropagation()}
          >
            <div className="ae-modal-head">
              <h3 id="del-quiz-title">Delete Quiz</h3>
              <button
                type="button"
                className="icon-button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                aria-label="Close confirmation dialog"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <p id="del-quiz-desc" className="ae-modal-body">
              Are you sure you want to permanently delete <strong>"{deleteTarget.title}"</strong> along with all its
              questions, student attempts, and linked calendar deadline? This cannot be undone.
            </p>
            <div className="ae-modal-actions">
              <button type="button" className="outline-btn small-btn" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Cancel
              </button>
              <button type="button" className="ae-danger-btn small-btn" onClick={confirmDeleteQuiz} disabled={deleting}>
                {deleting ? 'Deleting…' : 'Delete Quiz'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function AdminAssessmentOverview({ overview, onGoManage, onGoAttempts }) {
  const stats = overview?.stats || {}
  const recent = overview?.recentAttempts || []

  return (
    <section className="ae-quiz-section" aria-label="Assessment dashboard overview">
      <div className="ae-quiz-admin-kpis">
        <div className="ae-quiz-kpi-card">
          <span className="ae-quiz-kpi-icon tone-indigo">
            <ClipboardCheck size={19} aria-hidden="true" />
          </span>
          <div>
            <span className="ae-quiz-kpi-label">Total quizzes</span>
            <strong>{stats.totalQuizzes || 0}</strong>
            <span>{stats.publishedQuizzes || 0} published · {stats.draftQuizzes || 0} draft</span>
          </div>
        </div>
        <div className="ae-quiz-kpi-card">
          <span className="ae-quiz-kpi-icon tone-sky">
            <Users size={19} aria-hidden="true" />
          </span>
          <div>
            <span className="ae-quiz-kpi-label">Total attempts</span>
            <strong>{stats.totalAttempts || 0}</strong>
            <span>Submitted attempts</span>
          </div>
        </div>
        <div className="ae-quiz-kpi-card">
          <span className="ae-quiz-kpi-icon tone-green">
            <Award size={19} aria-hidden="true" />
          </span>
          <div>
            <span className="ae-quiz-kpi-label">Average score</span>
            <strong>{stats.averageScore || 0}%</strong>
            <span>{stats.passRate || 0}% pass rate</span>
          </div>
        </div>
        <div className="ae-quiz-kpi-card">
          <span className="ae-quiz-kpi-icon tone-amber">
            <HelpCircle size={19} aria-hidden="true" />
          </span>
          <div>
            <span className="ae-quiz-kpi-label">Students requiring review</span>
            <strong>{stats.studentsRequiringReview || 0}</strong>
            <span>{stats.pendingReviewCount || 0} attempts pending</span>
          </div>
        </div>
      </div>

      <div className="ae-quiz-panel">
        <div className="ae-quiz-panel-head">
          <div>
            <h2>Recent Quiz Attempts</h2>
            <p>Latest student submissions and short-answer attempts awaiting manual grading.</p>
          </div>
          <div className="ae-quiz-panel-head-actions">
            {stats.pendingReviewCount > 0 && (
              <button type="button" className="primary-btn small-btn" onClick={() => onGoAttempts(true)}>
                Review Pending ({stats.pendingReviewCount})
              </button>
            )}
            <button type="button" className="outline-btn small-btn" onClick={() => onGoAttempts(false)}>
              All Attempts
            </button>
            {recent.length > 0 && (
              <button type="button" className="outline-btn small-btn" onClick={onGoManage}>
                Manage quizzes
              </button>
            )}
          </div>
        </div>

        {recent.length > 0 ? (
          <div className="ae-quiz-table-wrap">
            <table className="ae-quiz-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Quiz</th>
                  <th>Course</th>
                  <th>Score</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {recent.map(r => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.studentName}</strong>
                      <small className="ae-quiz-cell-sub">{r.studentEmail}</small>
                    </td>
                    <td>{r.quizTitle}</td>
                    <td>{r.courseTitle}</td>
                    <td>
                      <strong>{r.obtainedMarks} / {r.totalMarks}</strong> ({r.percentage}%)
                    </td>
                    <td>
                      {r.requiresReview ? (
                        <QuizStatusPill status="pending_review" />
                      ) : r.passed ? (
                        <span className="ae-quiz-pill tone-available">Passed</span>
                      ) : (
                        <span className="ae-quiz-pill tone-fail">Not Passed</span>
                      )}
                    </td>
                    <td>{formatQuizDateTime(r.submittedAt)}</td>
                    <td>
                      <Link to={`/quiz-attempts/${r.id}/grade`} className="outline-btn small-btn">
                        {r.requiresReview ? 'Grade' : 'View'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ae-quiz-empty compact">
            <span className="ae-quiz-empty-icon"><ClipboardCheck size={24} aria-hidden="true" /></span>
            <h3>No quiz attempts yet</h3>
            <p>Student submissions will appear here once they complete a quiz.</p>
            {stats.draftQuizzes > 0 && stats.publishedQuizzes === 0 && (
              <p>Publish a draft quiz to make it available to students.</p>
            )}
            <button type="button" className="outline-btn small-btn" onClick={onGoManage}>
              Manage quizzes
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

function CreateQuizModal({ courses, onClose, onCreated }) {
  const [courseId, setCourseId] = useState(courses[0]?.id ? String(courses[0].id) : '')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [instructions, setInstructions] = useState('Read each question carefully. Your answers are saved automatically during the attempt.')
  const [difficulty, setDifficulty] = useState('Intermediate')
  const [durationMinutes, setDurationMinutes] = useState('20')
  const [passingPercentage, setPassingPercentage] = useState('60')
  const [maxAttempts, setMaxAttempts] = useState('2')
  const [dueDate, setDueDate] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const titleRef = useRef(null)

  useEffect(() => {
    titleRef.current?.focus()
    const onKey = e => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const submit = async e => {
    e.preventDefault()
    setError('')
    if (title.trim().length < 3) {
      setError('Quiz title must be at least 3 characters.')
      return
    }
    if (!courseId) {
      setError('Please select a course.')
      return
    }
    setBusy(true)
    try {
      const { data } = await api.post('/admin/quizzes', {
        courseId: Number(courseId),
        title: title.trim(),
        description: description.trim(),
        instructions: instructions.trim(),
        difficulty,
        durationMinutes: durationMinutes === '' ? null : Number(durationMinutes),
        passingPercentage: Number(passingPercentage),
        maxAttempts: Number(maxAttempts),
        dueDate: dueDate || null,
        status: 'Draft'
      })
      onCreated(data)
    } catch (err) {
      setError(err.response?.data?.error || 'Could not create quiz.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ae-modal-backdrop" role="presentation" onClick={() => !busy && onClose()}>
      <div
        className="ae-modal-dialog ae-quiz-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-quiz-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="ae-modal-head">
          <h3 id="create-quiz-modal-title">Create New Quiz</h3>
          <button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Close create quiz form">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form className="ae-quiz-form" onSubmit={submit}>
          {error && <div className="form-error" role="alert">{error}</div>}

          <div className="ae-quiz-field">
            <label htmlFor="new-quiz-title">Quiz Title *</label>
            <input
              ref={titleRef}
              id="new-quiz-title"
              type="text"
              required
              placeholder="e.g., Network Firewalls & IDS Mastery Quiz"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </div>

          <div className="ae-quiz-form-grid two">
            <div className="ae-quiz-field">
              <label htmlFor="new-quiz-course">Course *</label>
              <select id="new-quiz-course" value={courseId} onChange={e => setCourseId(e.target.value)} required>
                {courses.map(c => (
                  <option key={c.id} value={String(c.id)}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="ae-quiz-field">
              <label htmlFor="new-quiz-diff">Difficulty</label>
              <select id="new-quiz-diff" value={difficulty} onChange={e => setDifficulty(e.target.value)}>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="ae-quiz-form-grid three">
            <div className="ae-quiz-field">
              <label htmlFor="new-quiz-dur">Duration (min)</label>
              <input
                id="new-quiz-dur"
                type="number"
                min="0"
                max="360"
                placeholder="Untimed"
                value={durationMinutes}
                onChange={e => setDurationMinutes(e.target.value)}
              />
            </div>
            <div className="ae-quiz-field">
              <label htmlFor="new-quiz-pass">Passing %</label>
              <input
                id="new-quiz-pass"
                type="number"
                min="0"
                max="100"
                value={passingPercentage}
                onChange={e => setPassingPercentage(e.target.value)}
              />
            </div>
            <div className="ae-quiz-field">
              <label htmlFor="new-quiz-att">Max Attempts (0 = ∞)</label>
              <input
                id="new-quiz-att"
                type="number"
                min="0"
                max="20"
                value={maxAttempts}
                onChange={e => setMaxAttempts(e.target.value)}
              />
            </div>
          </div>

          <div className="ae-quiz-field">
            <label htmlFor="new-quiz-due">Deadline (Optional — syncs to Calendar when published)</label>
            <input
              id="new-quiz-due"
              type="datetime-local"
              value={dueDate}
              onChange={e => setDueDate(e.target.value)}
            />
          </div>

          <div className="ae-quiz-field">
            <label htmlFor="new-quiz-desc">Description</label>
            <textarea
              id="new-quiz-desc"
              rows={2}
              placeholder="Briefly summarize what this assessment covers..."
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>

          <div className="ae-quiz-field">
            <label htmlFor="new-quiz-inst">Student Instructions</label>
            <textarea
              id="new-quiz-inst"
              rows={2}
              value={instructions}
              onChange={e => setInstructions(e.target.value)}
            />
          </div>

          <div className="ae-modal-actions">
            <button type="button" className="outline-btn small-btn" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="primary-btn small-btn" disabled={busy}>
              {busy ? 'Creating…' : 'Create & Add Questions'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default QuizzesPage
