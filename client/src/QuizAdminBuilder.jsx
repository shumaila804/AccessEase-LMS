import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Edit3,
  HelpCircle,
  Plus,
  Save,
  Send,
  Settings,
  Trash2,
  Users,
  X,
  XCircle
} from 'lucide-react'
import api from './api'
import { DifficultyPill, QuizStatusPill, formatDurationSecs, formatQuizDateTime } from './QuizzesPage'
import './quizzes.css'

const QUESTION_TYPE_LABELS = {
  mcq: 'Multiple Choice (MCQ)',
  true_false: 'True / False',
  multiple_select: 'Multiple Select',
  short_answer: 'Short Answer (Manual Grading)'
}

export function QuizAdminBuilder({ notify }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [quiz, setQuiz] = useState(null)
  const [courses, setCourses] = useState([])
  const [modules, setModules] = useState([])
  const [activeTab, setActiveTab] = useState('questions')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Quiz settings form state
  const [form, setForm] = useState(null)
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsError, setSettingsError] = useState('')

  // Question editor modal
  const [qModal, setQModal] = useState({ open: false, question: null })
  const [deleteQTarget, setDeleteQTarget] = useState(null)

  const loadQuiz = useCallback(async () => {
    setError('')
    try {
      const [quizRes, coursesRes] = await Promise.all([
        api.get(`/admin/quizzes/${id}`),
        api.get('/admin/courses')
      ])
      const q = quizRes.data
      const cList = Array.isArray(coursesRes.data) ? coursesRes.data : []
      setQuiz(q)
      setCourses(cList)
      setModules(q.courseModules || [])
      setForm({
        courseId: String(q.courseId),
        moduleNumber: q.moduleNumber ? String(q.moduleNumber) : '',
        title: q.title || '',
        description: q.description || '',
        instructions: q.instructions || '',
        difficulty: q.difficulty || 'Intermediate',
        status: q.status || 'Draft',
        durationMinutes: q.durationMinutes ?? '',
        passingPercentage: q.passingPercentage ?? 60,
        maxAttempts: q.maxAttempts ?? 1,
        availableFrom: q.availableFrom || '',
        dueDate: q.dueDate || '',
        randomizeQuestions: Boolean(q.randomizeQuestions),
        layoutMode: q.layoutMode || 'single',
        resultRelease: q.resultRelease || 'immediate',
        allowReview: Boolean(q.allowReview),
        showCorrectAnswers: Boolean(q.showCorrectAnswers)
      })
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load quiz configuration.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadQuiz()
  }, [loadQuiz])

  const handleCourseChange = nextCid => {
    setForm(prev => ({ ...prev, courseId: nextCid, moduleNumber: '' }))
    const courseObj = courses.find(c => String(c.id) === String(nextCid))
    if (courseObj?.lessons?.length) {
      const modMap = new Map()
      for (const l of courseObj.lessons) {
        const num = l.module_number || 1
        if (!modMap.has(num)) modMap.set(num, { number: num, title: l.module_title || `Module ${num}` })
      }
      setModules(Array.from(modMap.values()).sort((a, b) => a.number - b.number))
    } else {
      setModules([])
    }
  }

  const saveSettings = async e => {
    e.preventDefault()
    setSettingsError('')
    setSavingSettings(true)
    try {
      const payload = {
        courseId: Number(form.courseId),
        moduleNumber: form.moduleNumber ? Number(form.moduleNumber) : null,
        title: form.title.trim(),
        description: form.description.trim(),
        instructions: form.instructions.trim(),
        difficulty: form.difficulty,
        status: form.status,
        durationMinutes: form.durationMinutes === '' ? null : Number(form.durationMinutes),
        passingPercentage: Number(form.passingPercentage),
        maxAttempts: Number(form.maxAttempts),
        availableFrom: form.availableFrom || null,
        dueDate: form.dueDate || null,
        randomizeQuestions: form.randomizeQuestions,
        layoutMode: form.layoutMode,
        resultRelease: form.resultRelease,
        allowReview: form.allowReview,
        showCorrectAnswers: form.showCorrectAnswers
      }
      const { data } = await api.put(`/admin/quizzes/${id}`, payload)
      setQuiz(prev => ({ ...prev, ...data }))
      notify?.('Quiz settings saved')
    } catch (err) {
      setSettingsError(err.response?.data?.error || 'Could not save quiz settings.')
    } finally {
      setSavingSettings(false)
    }
  }

  const togglePublish = async () => {
    if (!quiz) return
    const nextStatus = quiz.status === 'Published' ? 'Draft' : 'Published'
    try {
      const { data } = await api.patch(`/admin/quizzes/${quiz.id}/status`, { status: nextStatus })
      setQuiz(prev => ({ ...prev, ...data }))
      setForm(prev => ({ ...prev, status: data.status }))
      notify?.(nextStatus === 'Published' ? 'Quiz published to enrolled students' : 'Quiz unpublished (Draft)')
    } catch (err) {
      notify?.(err.response?.data?.error || 'Could not change quiz publish state')
    }
  }

  const deleteQuestion = async () => {
    if (!deleteQTarget) return
    try {
      await api.delete(`/admin/quizzes/${id}/questions/${deleteQTarget.id}`)
      setDeleteQTarget(null)
      notify?.('Question deleted')
      loadQuiz()
    } catch (err) {
      notify?.(err.response?.data?.error || 'Could not delete question')
    }
  }

  if (loading) {
    return (
      <div className="ae-quiz-loading" role="status" aria-busy="true">
        <div className="spinner" />
        <span>Loading quiz editor…</span>
      </div>
    )
  }

  if (error || !quiz || !form) {
    return (
      <div className="page-error" role="alert">
        <div><AlertCircle size={20} /></div>
        <p>{error || 'Quiz not found'}</p>
        <Link to="/quizzes" className="outline-btn small-btn">Back to Quizzes</Link>
      </div>
    )
  }

  const questions = quiz.questions || []

  return (
    <div className="ae-quiz-page">
      <div className="ae-quiz-back-row">
        <Link to="/quizzes" className="text-link">
          <ArrowLeft size={15} aria-hidden="true" /> Back to Quizzes &amp; Assessments
        </Link>
      </div>

      <header className="ae-quiz-page-head">
        <div>
          <div className="ae-quiz-card-badges" style={{ marginBottom: '0.45rem' }}>
            <QuizStatusPill status={quiz.status} />
            <DifficultyPill difficulty={quiz.difficulty} />
            <span className="ae-quiz-course-chip">
              <BookOpen size={12} aria-hidden="true" /> {quiz.courseTitle}
              {quiz.moduleNumber ? ` · Module ${quiz.moduleNumber}` : ''}
            </span>
          </div>
          <h1>{quiz.title}</h1>
          <p>
            {questions.length} {questions.length === 1 ? 'question' : 'questions'} · {quiz.totalMarks} total marks ·{' '}
            {quiz.passingPercentage}% passing score · {quiz.durationMinutes ? `${quiz.durationMinutes} min` : 'Untimed'}
          </p>
        </div>

        <div className="ae-quiz-head-actions">
          <button
            type="button"
            className="outline-btn small-btn"
            onClick={() => navigate(`/quizzes/${quiz.id}/take`)}
            disabled={questions.length === 0}
            title={questions.length === 0 ? 'Add at least one question to preview' : 'Preview student quiz experience'}
          >
            Preview Quiz
          </button>
          <button
            type="button"
            className={quiz.status === 'Published' ? 'outline-btn small-btn' : 'primary-btn small-btn'}
            onClick={togglePublish}
          >
            {quiz.status === 'Published' ? 'Unpublish' : 'Publish Quiz'}
          </button>
        </div>
      </header>

      {/* Builder Tabs */}
      <div className="ae-quiz-admin-tabs" role="tablist" aria-label="Quiz editor sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'questions'}
          className={`ae-quiz-tab-btn ${activeTab === 'questions' ? 'active' : ''}`}
          onClick={() => setActiveTab('questions')}
        >
          <HelpCircle size={15} aria-hidden="true" />
          <span>Questions ({questions.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'settings'}
          className={`ae-quiz-tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <Settings size={15} aria-hidden="true" />
          <span>Quiz Settings &amp; Schedule</span>
        </button>
      </div>

      {activeTab === 'questions' ? (
        <section className="ae-quiz-panel" aria-label="Quiz questions editor">
          <div className="ae-quiz-panel-head">
            <div>
              <h2>Question Bank ({questions.length})</h2>
              <p>Total Marks: <strong>{quiz.totalMarks}</strong>. Supports MCQ, True/False, Multiple Select, and Short Answer.</p>
            </div>
            <button
              type="button"
              className="primary-btn small-btn"
              onClick={() => setQModal({ open: true, question: null })}
            >
              <Plus size={15} aria-hidden="true" /> Add Question
            </button>
          </div>

          {questions.length > 0 ? (
            <div className="ae-quiz-q-list">
              {questions.map((q, idx) => (
                <article key={q.id} className="ae-quiz-q-card">
                  <div className="ae-quiz-q-head">
                    <div className="ae-quiz-card-badges">
                      <span className="ae-quiz-q-num">Q{idx + 1}</span>
                      <span className="ae-quiz-type-tag">{QUESTION_TYPE_LABELS[q.questionType] || q.questionType}</span>
                      <DifficultyPill difficulty={q.difficulty} />
                      <span className="ae-quiz-marks-tag">{q.marks} {q.marks === 1 ? 'mark' : 'marks'}</span>
                    </div>
                    <div className="ae-quiz-q-actions">
                      <button
                        type="button"
                        className="outline-btn small-btn"
                        onClick={() => setQModal({ open: true, question: q })}
                      >
                        <Edit3 size={13} aria-hidden="true" /> Edit
                      </button>
                      <button
                        type="button"
                        className="outline-btn small-btn ae-quiz-danger-outline"
                        onClick={() => setDeleteQTarget(q)}
                      >
                        <Trash2 size={13} aria-hidden="true" /> Delete
                      </button>
                    </div>
                  </div>

                  <p className="ae-quiz-q-text">{q.questionText}</p>

                  {q.questionType === 'short_answer' ? (
                    <div className="ae-quiz-short-ref">
                      <strong>Reference / Expected Answer Guide (Manual Grading):</strong>
                      {q.expectedAnswers?.length > 0 ? (
                        <ul>
                          {q.expectedAnswers.map((ans, i) => <li key={i}>{ans}</li>)}
                        </ul>
                      ) : (
                        <p className="muted">No reference answer listed — instructor will review free-text response.</p>
                      )}
                    </div>
                  ) : (
                    <ul className="ae-quiz-opt-preview">
                      {q.options.map(opt => (
                        <li key={opt.id} className={opt.isCorrect ? 'correct' : ''}>
                          {opt.isCorrect ? (
                            <CheckCircle2 size={15} aria-hidden="true" />
                          ) : (
                            <span className="ae-quiz-opt-dot" aria-hidden="true" />
                          )}
                          <span>{opt.optionText}</span>
                          {opt.isCorrect && <b className="ae-quiz-correct-label">Correct</b>}
                        </li>
                      ))}
                    </ul>
                  )}

                  {q.explanation && (
                    <div className="ae-quiz-explanation-box">
                      <strong>Feedback / Explanation:</strong> {q.explanation}
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="ae-quiz-empty">
              <div className="ae-quiz-empty-icon"><HelpCircle size={26} aria-hidden="true" /></div>
              <h3>No questions added yet</h3>
              <p>Add at least one MCQ, True/False, Multiple Select, or Short Answer question before publishing this quiz.</p>
              <button
                type="button"
                className="primary-btn small-btn"
                onClick={() => setQModal({ open: true, question: null })}
              >
                <Plus size={15} aria-hidden="true" /> Add First Question
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="ae-quiz-panel" aria-label="Quiz settings form">
          <form className="ae-quiz-form" onSubmit={saveSettings}>
            {settingsError && <div className="form-error" role="alert">{settingsError}</div>}

            <div className="ae-quiz-field">
              <label htmlFor="qs-title">Quiz Title *</label>
              <input
                id="qs-title"
                type="text"
                required
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div className="ae-quiz-form-grid three">
              <div className="ae-quiz-field">
                <label htmlFor="qs-course">Course *</label>
                <select id="qs-course" value={form.courseId} onChange={e => handleCourseChange(e.target.value)}>
                  {courses.map(c => (
                    <option key={c.id} value={String(c.id)}>{c.title}</option>
                  ))}
                </select>
              </div>
              <div className="ae-quiz-field">
                <label htmlFor="qs-module">Module (Optional)</label>
                <select
                  id="qs-module"
                  value={form.moduleNumber}
                  onChange={e => setForm({ ...form, moduleNumber: e.target.value })}
                >
                  <option value="">Entire Course</option>
                  {modules.map(m => (
                    <option key={m.number} value={String(m.number)}>
                      Module {m.number}: {m.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ae-quiz-field">
                <label htmlFor="qs-diff">Difficulty</label>
                <select id="qs-diff" value={form.difficulty} onChange={e => setForm({ ...form, difficulty: e.target.value })}>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div className="ae-quiz-field">
              <label htmlFor="qs-desc">Description</label>
              <textarea
                id="qs-desc"
                rows={2}
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="ae-quiz-field">
              <label htmlFor="qs-inst">Student Instructions (Shown before starting)</label>
              <textarea
                id="qs-inst"
                rows={3}
                value={form.instructions}
                onChange={e => setForm({ ...form, instructions: e.target.value })}
              />
            </div>

            <div className="ae-quiz-form-grid three">
              <div className="ae-quiz-field">
                <label htmlFor="qs-dur">Time Limit (minutes, blank = untimed)</label>
                <input
                  id="qs-dur"
                  type="number"
                  min="0"
                  max="360"
                  value={form.durationMinutes}
                  onChange={e => setForm({ ...form, durationMinutes: e.target.value })}
                />
              </div>
              <div className="ae-quiz-field">
                <label htmlFor="qs-pass">Passing Percentage (%)</label>
                <input
                  id="qs-pass"
                  type="number"
                  min="0"
                  max="100"
                  value={form.passingPercentage}
                  onChange={e => setForm({ ...form, passingPercentage: e.target.value })}
                />
              </div>
              <div className="ae-quiz-field">
                <label htmlFor="qs-attempts">Maximum Attempts (0 = Unlimited)</label>
                <input
                  id="qs-attempts"
                  type="number"
                  min="0"
                  max="20"
                  value={form.maxAttempts}
                  onChange={e => setForm({ ...form, maxAttempts: e.target.value })}
                />
              </div>
            </div>

            <div className="ae-quiz-form-grid two">
              <div className="ae-quiz-field">
                <label htmlFor="qs-avail">Available From (Optional)</label>
                <input
                  id="qs-avail"
                  type="datetime-local"
                  value={form.availableFrom}
                  onChange={e => setForm({ ...form, availableFrom: e.target.value })}
                />
              </div>
              <div className="ae-quiz-field">
                <label htmlFor="qs-due">Deadline (Syncs automatically with Calendar when published)</label>
                <input
                  id="qs-due"
                  type="datetime-local"
                  value={form.dueDate}
                  onChange={e => setForm({ ...form, dueDate: e.target.value })}
                />
              </div>
            </div>

            <div className="ae-quiz-form-grid three">
              <div className="ae-quiz-field">
                <label htmlFor="qs-layout">Question Layout</label>
                <select id="qs-layout" value={form.layoutMode} onChange={e => setForm({ ...form, layoutMode: e.target.value })}>
                  <option value="single">One question at a time</option>
                  <option value="all">All questions on one page</option>
                </select>
              </div>
              <div className="ae-quiz-field">
                <label htmlFor="qs-release">Result Release Policy</label>
                <select id="qs-release" value={form.resultRelease} onChange={e => setForm({ ...form, resultRelease: e.target.value })}>
                  <option value="immediate">Immediately after submission</option>
                  <option value="after_grading">After manual grading is complete</option>
                  <option value="after_due_date">After quiz deadline passes</option>
                  <option value="manual">Manual release by instructor</option>
                </select>
              </div>
              <div className="ae-quiz-field">
                <label htmlFor="qs-status">Publication Status</label>
                <select id="qs-status" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                  <option value="Draft">Draft (Hidden from students)</option>
                  <option value="Published">Published (Visible to enrolled students)</option>
                </select>
              </div>
            </div>

            <div className="ae-quiz-toggles-box">
              <label className="ae-cal-checkbox-row">
                <input
                  type="checkbox"
                  checked={form.randomizeQuestions}
                  onChange={e => setForm({ ...form, randomizeQuestions: e.target.checked })}
                />
                <span>
                  <strong>Randomize question order</strong>
                  <small>Shuffle question sequence uniquely for each student attempt.</small>
                </span>
              </label>
              <label className="ae-cal-checkbox-row">
                <input
                  type="checkbox"
                  checked={form.allowReview}
                  onChange={e => setForm({ ...form, allowReview: e.target.checked })}
                />
                <span>
                  <strong>Allow students to review submitted questions</strong>
                  <small>When enabled, students can view their answers after results are released.</small>
                </span>
              </label>
              <label className="ae-cal-checkbox-row">
                <input
                  type="checkbox"
                  checked={form.showCorrectAnswers}
                  disabled={!form.allowReview}
                  onChange={e => setForm({ ...form, showCorrectAnswers: e.target.checked })}
                />
                <span>
                  <strong>Reveal correct answers &amp; explanations during review</strong>
                  <small>Disable this to hide correct options and explanations from student results.</small>
                </span>
              </label>
            </div>

            <div className="ae-quiz-form-footer">
              <button type="submit" className="primary-btn" disabled={savingSettings}>
                <Save size={16} aria-hidden="true" /> {savingSettings ? 'Saving…' : 'Save Quiz Settings'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Add / Edit Question Modal */}
      {qModal.open && (
        <QuestionEditorModal
          quizId={quiz.id}
          initialQuestion={qModal.question}
          onClose={() => setQModal({ open: false, question: null })}
          onSaved={() => {
            setQModal({ open: false, question: null })
            notify?.(qModal.question ? 'Question updated' : 'Question added')
            loadQuiz()
          }}
        />
      )}

      {/* Delete Question Confirm */}
      {deleteQTarget && (
        <div className="ae-modal-backdrop" role="presentation" onClick={() => setDeleteQTarget(null)}>
          <div className="ae-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="del-q-title" onClick={e => e.stopPropagation()}>
            <div className="ae-modal-head">
              <h3 id="del-q-title">Delete Question</h3>
              <button type="button" className="icon-button" onClick={() => setDeleteQTarget(null)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <p className="ae-modal-body">
              Delete this question? Quiz total marks will recalculate automatically.
            </p>
            <div className="ae-modal-actions">
              <button type="button" className="outline-btn small-btn" onClick={() => setDeleteQTarget(null)}>Cancel</button>
              <button type="button" className="ae-danger-btn small-btn" onClick={deleteQuestion}>Delete Question</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function QuestionEditorModal({ quizId, initialQuestion, onClose, onSaved }) {
  const [questionType, setQuestionType] = useState(initialQuestion?.questionType || 'mcq')
  const [questionText, setQuestionText] = useState(initialQuestion?.questionText || '')
  const [marks, setMarks] = useState(String(initialQuestion?.marks ?? 2))
  const [difficulty, setDifficulty] = useState(initialQuestion?.difficulty || 'Intermediate')
  const [allowMultipleCorrect, setAllowMultipleCorrect] = useState(Boolean(initialQuestion?.allowMultipleCorrect))
  const [explanation, setExplanation] = useState(initialQuestion?.explanation || '')
  const [expectedText, setExpectedText] = useState((initialQuestion?.expectedAnswers || []).join('\n'))
  const [options, setOptions] = useState(() => {
    if (initialQuestion?.options?.length) {
      return initialQuestion.options.map(o => ({ optionText: o.optionText, isCorrect: Boolean(o.isCorrect) }))
    }
    return [
      { optionText: '', isCorrect: true },
      { optionText: '', isCorrect: false },
      { optionText: '', isCorrect: false },
      { optionText: '', isCorrect: false }
    ]
  })
  const [tfCorrect, setTfCorrect] = useState(() => {
    if (initialQuestion?.questionType === 'true_false') {
      const trueOpt = initialQuestion.options?.find(o => o.optionText.toLowerCase() === 'true')
      return trueOpt ? Boolean(trueOpt.isCorrect) : true
    }
    return true
  })

  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape' && !saving) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [saving, onClose])

  const setSingleCorrect = idx => {
    setOptions(prev => prev.map((o, i) => ({ ...o, isCorrect: i === idx })))
  }

  const toggleCorrect = idx => {
    setOptions(prev => prev.map((o, i) => (i === idx ? { ...o, isCorrect: !o.isCorrect } : o)))
  }

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    const isMulti = questionType === 'multiple_select' || (questionType === 'mcq' && allowMultipleCorrect)
    const payload = {
      questionType,
      questionText: questionText.trim(),
      marks: Number(marks),
      difficulty,
      explanation: explanation.trim(),
      allowMultipleCorrect: isMulti,
      expectedAnswers:
        questionType === 'short_answer'
          ? expectedText.split('\n').map(s => s.trim()).filter(Boolean)
          : [],
      options:
        questionType === 'true_false'
          ? [
              { optionText: 'True', isCorrect: tfCorrect },
              { optionText: 'False', isCorrect: !tfCorrect }
            ]
          : questionType === 'short_answer'
          ? []
          : options
    }

    setSaving(true)
    try {
      if (initialQuestion?.id) {
        await api.put(`/admin/quizzes/${quizId}/questions/${initialQuestion.id}`, payload)
      } else {
        await api.post(`/admin/quizzes/${quizId}/questions`, payload)
      }
      onSaved()
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save question.')
    } finally {
      setSaving(false)
    }
  }

  const isMultiMode = questionType === 'multiple_select' || (questionType === 'mcq' && allowMultipleCorrect)

  return (
    <div className="ae-modal-backdrop" role="presentation" onClick={() => !saving && onClose()}>
      <div
        className="ae-modal-dialog ae-quiz-modal large"
        role="dialog"
        aria-modal="true"
        aria-labelledby="q-editor-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="ae-modal-head">
          <h3 id="q-editor-title">{initialQuestion ? 'Edit Question' : 'Add Quiz Question'}</h3>
          <button type="button" className="icon-button" onClick={onClose} disabled={saving} aria-label="Close question editor">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form className="ae-quiz-form" onSubmit={handleSubmit}>
          {error && <div className="form-error" role="alert">{error}</div>}

          <div className="ae-quiz-form-grid three">
            <div className="ae-quiz-field">
              <label htmlFor="qe-type">Question Type</label>
              <select
                id="qe-type"
                value={questionType}
                onChange={e => {
                  const next = e.target.value
                  setQuestionType(next)
                  if (next === 'multiple_select') setAllowMultipleCorrect(true)
                  if (next === 'mcq') setAllowMultipleCorrect(false)
                }}
              >
                <option value="mcq">Multiple Choice (MCQ)</option>
                <option value="true_false">True / False</option>
                <option value="multiple_select">Multiple Select</option>
                <option value="short_answer">Short Answer (Manual Review)</option>
              </select>
            </div>
            <div className="ae-quiz-field">
              <label htmlFor="qe-marks">Marks *</label>
              <input
                id="qe-marks"
                type="number"
                step="0.5"
                min="0.5"
                max="100"
                required
                value={marks}
                onChange={e => setMarks(e.target.value)}
              />
            </div>
            <div className="ae-quiz-field">
              <label htmlFor="qe-diff">Difficulty</label>
              <select id="qe-diff" value={difficulty} onChange={e => setDifficulty(e.target.value)}>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="ae-quiz-field">
            <label htmlFor="qe-text">Question Prompt *</label>
            <textarea
              id="qe-text"
              rows={3}
              required
              placeholder="Write a clear, unambiguous cybersecurity question..."
              value={questionText}
              onChange={e => setQuestionText(e.target.value)}
            />
          </div>

          {questionType === 'mcq' && (
            <label className="ae-quiz-check-inline">
              <input
                type="checkbox"
                checked={allowMultipleCorrect}
                onChange={e => {
                  const checked = e.target.checked
                  setAllowMultipleCorrect(checked)
                  if (!checked) {
                    const firstIdx = Math.max(0, options.findIndex(o => o.isCorrect))
                    setSingleCorrect(firstIdx)
                  }
                }}
              />
              <span>Allow multiple correct answers for this MCQ</span>
            </label>
          )}

          {questionType === 'true_false' && (
            <fieldset className="ae-quiz-tf-fieldset">
              <legend>Correct Answer</legend>
              <label>
                <input type="radio" name="tf-correct" checked={tfCorrect} onChange={() => setTfCorrect(true)} />
                <span>True</span>
              </label>
              <label>
                <input type="radio" name="tf-correct" checked={!tfCorrect} onChange={() => setTfCorrect(false)} />
                <span>False</span>
              </label>
            </fieldset>
          )}

          {(questionType === 'mcq' || questionType === 'multiple_select') && (
            <div className="ae-quiz-options-editor">
              <div className="ae-quiz-options-head">
                <strong>Answer Options ({isMultiMode ? 'Select all correct answers' : 'Select one correct answer'})</strong>
                <button
                  type="button"
                  className="outline-btn small-btn"
                  onClick={() => setOptions(prev => [...prev, { optionText: '', isCorrect: false }])}
                  disabled={options.length >= 8}
                >
                  <Plus size={13} aria-hidden="true" /> Add Option
                </button>
              </div>
              {options.map((opt, idx) => (
                <div key={idx} className="ae-quiz-opt-edit-row">
                  <input
                    type={isMultiMode ? 'checkbox' : 'radio'}
                    name="correct-opt"
                    aria-label={`Mark option ${idx + 1} as correct`}
                    checked={opt.isCorrect}
                    onChange={() => (isMultiMode ? toggleCorrect(idx) : setSingleCorrect(idx))}
                  />
                  <input
                    type="text"
                    aria-label={`Option ${idx + 1} text`}
                    placeholder={`Option ${idx + 1}`}
                    value={opt.optionText}
                    onChange={e =>
                      setOptions(prev =>
                        prev.map((item, i) => (i === idx ? { ...item, optionText: e.target.value } : item))
                      )
                    }
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      className="icon-button ae-cal-danger-icon"
                      aria-label={`Remove option ${idx + 1}`}
                      onClick={() => setOptions(prev => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {questionType === 'short_answer' && (
            <div className="ae-quiz-field">
              <label htmlFor="qe-expected">Expected / Reference Answers (One per line — used by instructors during manual grading)</label>
              <textarea
                id="qe-expected"
                rows={3}
                placeholder="Example: Defense in depth layers multiple independent security controls..."
                value={expectedText}
                onChange={e => setExpectedText(e.target.value)}
              />
              <small className="muted">
                Short-answer submissions are always held for instructor review and are never auto-graded blindly.
              </small>
            </div>
          )}

          <div className="ae-quiz-field">
            <label htmlFor="qe-exp">Explanation / Feedback (Optional — shown when answer review is enabled)</label>
            <textarea
              id="qe-exp"
              rows={2}
              placeholder="Explain why the correct answer is right to reinforce student learning..."
              value={explanation}
              onChange={e => setExplanation(e.target.value)}
            />
          </div>

          <div className="ae-modal-actions">
            <button type="button" className="outline-btn small-btn" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="primary-btn small-btn" disabled={saving}>
              {saving ? 'Saving…' : initialQuestion ? 'Update Question' : 'Add Question'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function AdminGradeAttemptPage({ notify }) {
  const { attemptId } = useParams()
  const [data, setData] = useState(null)
  const [grades, setGrades] = useState({})
  const [overallFeedback, setOverallFeedback] = useState('')
  const [releaseResults, setReleaseResults] = useState(true)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const res = await api.get(`/admin/attempts/${attemptId}`)
      setData(res.data)
      setOverallFeedback(res.data.overallFeedback || '')
      const map = {}
      for (const item of res.data.review || []) {
        map[item.questionId] = {
          marksAwarded: item.marksAwarded !== null && item.marksAwarded !== undefined ? String(item.marksAwarded) : '',
          graderFeedback: item.graderFeedback || ''
        }
      }
      setGrades(map)
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load student attempt.')
    } finally {
      setLoading(false)
    }
  }, [attemptId])

  useEffect(() => {
    load()
  }, [load])

  const handleSave = async e => {
    e.preventDefault()
    setError('')
    const gradeEntries = []
    for (const item of data.review || []) {
      const g = grades[item.questionId]
      if (!g) continue
      if (item.questionType === 'short_answer' || item.needsReview || g.marksAwarded !== String(item.marksAwarded ?? '') || g.graderFeedback !== (item.graderFeedback || '')) {
        if (g.marksAwarded === '') {
          setError(`Please assign marks for Question ${item.index} (0 to ${item.maxMarks}).`)
          return
        }
        const num = Number(g.marksAwarded)
        if (!Number.isFinite(num) || num < 0 || num > item.maxMarks) {
          setError(`Marks for Question ${item.index} must be between 0 and ${item.maxMarks}.`)
          return
        }
        gradeEntries.push({
          questionId: item.questionId,
          marksAwarded: num,
          graderFeedback: g.graderFeedback || ''
        })
      }
    }

    setSaving(true)
    try {
      const res = await api.put(`/admin/attempts/${attemptId}/grade`, {
        grades: gradeEntries,
        overallFeedback,
        releaseResults
      })
      setData(res.data)
      notify?.('Grades and feedback saved; student notified')
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save grades.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="ae-quiz-loading" role="status" aria-busy="true">
        <div className="spinner" />
        <span>Loading attempt for grading…</span>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="page-error" role="alert">
        <div><AlertCircle size={20} /></div>
        <p>{error || 'Attempt not found'}</p>
        <Link to="/quizzes" className="outline-btn small-btn">Back to Quizzes</Link>
      </div>
    )
  }

  return (
    <div className="ae-quiz-page">
      <div className="ae-quiz-back-row">
        <Link to="/quizzes" className="text-link">
          <ArrowLeft size={15} aria-hidden="true" /> Back to Assessments &amp; Attempts
        </Link>
      </div>

      <header className="ae-quiz-page-head">
        <div>
          <div className="ae-quiz-card-badges" style={{ marginBottom: '0.4rem' }}>
            <QuizStatusPill status={data.requiresReview ? 'pending_review' : 'graded'} />
            <span className="ae-quiz-course-chip"><BookOpen size={12} /> {data.courseTitle}</span>
          </div>
          <h1>Grade Attempt: {data.quizTitle}</h1>
          <p>
            Student: <strong>{data.student?.name}</strong> ({data.student?.email}) · Attempt #{data.attemptNumber} ·
            Submitted {formatQuizDateTime(data.submittedAt)} · Time taken: {formatDurationSecs(data.durationSeconds)}
          </p>
        </div>
        <div className="ae-quiz-score-chip-lg">
          <span>Current Score</span>
          <strong>
            {data.obtainedMarks ?? 0} / {data.totalMarks} ({data.percentage ?? 0}%)
          </strong>
        </div>
      </header>

      {error && <div className="form-error" role="alert">{error}</div>}

      <form className="ae-quiz-grade-form" onSubmit={handleSave}>
        {(data.review || []).map(item => {
          const g = grades[item.questionId] || { marksAwarded: '', graderFeedback: '' }
          return (
            <article key={item.questionId} className={`ae-quiz-q-card ${item.needsReview ? 'needs-review' : ''}`}>
              <div className="ae-quiz-q-head">
                <div className="ae-quiz-card-badges">
                  <span className="ae-quiz-q-num">Q{item.index}</span>
                  <span className="ae-quiz-type-tag">{QUESTION_TYPE_LABELS[item.questionType] || item.questionType}</span>
                  <span className="ae-quiz-marks-tag">Max {item.maxMarks} marks</span>
                  {item.needsReview && <QuizStatusPill status="pending_review" />}
                </div>
              </div>

              <p className="ae-quiz-q-text">{item.questionText}</p>

              {item.questionType === 'short_answer' ? (
                <div className="ae-quiz-short-grade-box">
                  <div className="ae-quiz-student-ans">
                    <strong>Student Response:</strong>
                    <p>{item.answerText || <em>(No answer submitted)</em>}</p>
                  </div>
                  {item.expectedAnswers?.length > 0 && (
                    <div className="ae-quiz-short-ref">
                      <strong>Expected / Reference Answer Guide:</strong>
                      <ul>
                        {item.expectedAnswers.map((a, i) => <li key={i}>{a}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <ul className="ae-quiz-opt-preview">
                  {item.options.map(opt => (
                    <li
                      key={opt.id}
                      className={`${opt.isCorrect ? 'correct' : ''} ${opt.selected && !opt.isCorrect ? 'wrong' : ''}`}
                    >
                      {opt.selected ? (
                        opt.isCorrect ? <CheckCircle2 size={15} /> : <XCircle size={15} />
                      ) : (
                        <span className="ae-quiz-opt-dot" />
                      )}
                      <span>{opt.optionText}</span>
                      {opt.selected && <b className="ae-quiz-selected-tag">Student selected</b>}
                      {opt.isCorrect && <b className="ae-quiz-correct-label">Correct</b>}
                    </li>
                  ))}
                </ul>
              )}

              <div className="ae-quiz-grade-inputs">
                <div className="ae-quiz-field">
                  <label htmlFor={`grade-marks-${item.questionId}`}>
                    Awarded Marks (0 – {item.maxMarks})
                  </label>
                  <input
                    id={`grade-marks-${item.questionId}`}
                    type="number"
                    step="0.5"
                    min="0"
                    max={item.maxMarks}
                    required={item.questionType === 'short_answer' || item.needsReview}
                    value={g.marksAwarded}
                    onChange={e =>
                      setGrades(prev => ({
                        ...prev,
                        [item.questionId]: { ...g, marksAwarded: e.target.value }
                      }))
                    }
                  />
                </div>
                <div className="ae-quiz-field">
                  <label htmlFor={`grade-fb-${item.questionId}`}>Question Feedback (Optional)</label>
                  <input
                    id={`grade-fb-${item.questionId}`}
                    type="text"
                    placeholder="Provide constructive grading feedback..."
                    value={g.graderFeedback}
                    onChange={e =>
                      setGrades(prev => ({
                        ...prev,
                        [item.questionId]: { ...g, graderFeedback: e.target.value }
                      }))
                    }
                  />
                </div>
              </div>
            </article>
          )
        })}

        <section className="ae-quiz-panel">
          <div className="ae-quiz-field">
            <label htmlFor="overall-fb">Overall Attempt Feedback (Visible to Student)</label>
            <textarea
              id="overall-fb"
              rows={3}
              placeholder="Summarize strengths and areas to review..."
              value={overallFeedback}
              onChange={e => setOverallFeedback(e.target.value)}
            />
          </div>

          <label className="ae-cal-checkbox-row" style={{ marginTop: '0.75rem' }}>
            <input
              type="checkbox"
              checked={releaseResults}
              onChange={e => setReleaseResults(e.target.checked)}
            />
            <span>
              <strong>Release graded results &amp; notify student</strong>
              <small>Send a grading feedback notification and allow the student to view their final score.</small>
            </span>
          </label>

          <div className="ae-quiz-form-footer" style={{ marginTop: '1rem' }}>
            <Link to="/quizzes" className="outline-btn">Cancel</Link>
            <button type="submit" className="primary-btn" disabled={saving}>
              <Check size={16} aria-hidden="true" /> {saving ? 'Saving Grades…' : 'Save Grades & Notify Student'}
            </button>
          </div>
        </section>
      </form>
    </div>
  )
}
