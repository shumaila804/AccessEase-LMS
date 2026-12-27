import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  HelpCircle,
  Lock,
  Play,
  Send,
  Square,
  Volume2,
  X,
  XCircle
} from 'lucide-react'
import api from './api'
import { DifficultyPill, QuizStatusPill, formatDurationSecs, formatQuizDateTime } from './QuizzesPage'
import './quizzes.css'

function formatCountdown(secs) {
  if (secs === null || secs === undefined) return ''
  const s = Math.max(0, Math.floor(secs))
  const hrs = Math.floor(s / 3600)
  const mins = Math.floor((s % 3600) / 60)
  const rem = s % 60
  const p = n => String(n).padStart(2, '0')
  return hrs > 0 ? `${hrs}:${p(mins)}:${p(rem)}` : `${p(mins)}:${p(rem)}`
}

export function QuizTakePage({ notify }) {
  const { id } = useParams()
  const navigate = useNavigate()

  const [quizInfo, setQuizInfo] = useState(null)
  const [attempt, setAttempt] = useState(null) // active attempt payload
  const [responses, setResponses] = useState({})
  const [currentIndex, setCurrentIndex] = useState(0)
  const [remainingSec, setRemainingSec] = useState(null)
  const [timerWarning, setTimerWarning] = useState('')
  const [saveState, setSaveState] = useState('saved') // 'saved' | 'saving' | 'error'
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [starting, setStarting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [speakingQid, setSpeakingQid] = useState(null)
  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'

  const responsesRef = useRef(responses)
  responsesRef.current = responses
  const autoSubmitFiredRef = useRef(false)
  const textSaveTimersRef = useRef({})
  const warned5Ref = useRef(false)
  const warned1Ref = useRef(false)

  const stopSpeech = useCallback(() => {
    if (speechSupported) window.speechSynthesis.cancel()
    setSpeakingQid(null)
  }, [speechSupported])

  useEffect(() => {
    return () => {
      Object.values(textSaveTimersRef.current).forEach(t => window.clearTimeout(t))
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const loadQuizInfo = useCallback(async () => {
    setError('')
    try {
      const { data } = await api.get(`/quizzes/${id}`)
      setQuizInfo(data)
      // If there is an active in-progress attempt, automatically resume it safely on refresh!
      if (data.activeAttemptId) {
        const res = await api.get(`/quiz-attempts/${data.activeAttemptId}`)
        if (res.data.status === 'in_progress') {
          setAttempt(res.data)
          setResponses(res.data.savedResponses || {})
          setRemainingSec(res.data.remainingSeconds)
        } else {
          navigate(`/quiz-attempts/${data.activeAttemptId}/results`, { replace: true })
          return
        }
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load quiz details.')
    } finally {
      setLoading(false)
    }
  }, [id, navigate])

  useEffect(() => {
    loadQuizInfo()
  }, [loadQuizInfo])

  // Browser leave warning during active attempt
  useEffect(() => {
    if (!attempt || submitting) return
    const onBeforeUnload = e => {
      e.preventDefault()
      e.returnValue = 'You have an active quiz attempt. Your answers are saved, but the timer continues running.'
      return e.returnValue
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [attempt, submitting])

  const submitAttempt = useCallback(
    async (autoExpired = false) => {
      if (!attempt || submitting) return
      setSubmitting(true)
      stopSpeech()
      Object.values(textSaveTimersRef.current).forEach(t => window.clearTimeout(t))
      try {
        const { data } = await api.post(`/quiz-attempts/${attempt.attemptId}/submit`, {
          responses: responsesRef.current,
          autoExpired
        })
        notify?.(autoExpired ? 'Time expired — quiz submitted automatically' : 'Quiz submitted successfully')
        navigate(`/quiz-attempts/${data.id}/results`, { replace: true })
      } catch (err) {
        setError(err.response?.data?.error || 'Could not submit quiz. Please try again.')
        setSubmitting(false)
        setConfirmOpen(false)
      }
    },
    [attempt, submitting, stopSpeech, notify, navigate]
  )

  // Countdown timer synced to server expiresAt
  useEffect(() => {
    if (!attempt?.expiresAt) return
    const expiresMs = new Date(attempt.expiresAt).getTime()
    const tick = () => {
      const secs = Math.max(0, Math.floor((expiresMs - Date.now()) / 1000))
      setRemainingSec(secs)
      if (secs <= 300 && secs > 60 && !warned5Ref.current) {
        warned5Ref.current = true
        setTimerWarning('5 minutes remaining on this quiz.')
      } else if (secs <= 60 && secs > 0 && !warned1Ref.current) {
        warned1Ref.current = true
        setTimerWarning('Less than 1 minute remaining! Your quiz will auto-submit at 00:00.')
      }
      if (secs <= 0 && !autoSubmitFiredRef.current) {
        autoSubmitFiredRef.current = true
        submitAttempt(true)
      }
    }
    tick()
    const interval = window.setInterval(tick, 1000)
    return () => window.clearInterval(interval)
  }, [attempt?.expiresAt, submitAttempt])

  const handleStartQuiz = async () => {
    setError('')
    setStarting(true)
    try {
      const { data } = await api.post(`/quizzes/${id}/start`)
      if (data.autoSubmitted && data.attemptId) {
        notify?.('Your previous attempt expired and was automatically submitted.')
        navigate(`/quiz-attempts/${data.attemptId}/results`, { replace: true })
        return
      }
      setAttempt(data)
      setResponses(data.savedResponses || {})
      setRemainingSec(data.remainingSeconds)
      setCurrentIndex(0)
      autoSubmitFiredRef.current = false
    } catch (err) {
      setError(err.response?.data?.error || 'Could not start quiz attempt.')
    } finally {
      setStarting(false)
    }
  }

  const persistResponse = useCallback(
    async (questionId, nextValue) => {
      if (!attempt) return
      setSaveState('saving')
      try {
        await api.put(`/quiz-attempts/${attempt.attemptId}/responses`, {
          questionId,
          selectedOptionIds: nextValue.selectedOptionIds || [],
          answerText: nextValue.answerText || ''
        })
        setSaveState('saved')
      } catch (err) {
        if (err.response?.data?.autoSubmitted && err.response?.data?.attemptId) {
          navigate(`/quiz-attempts/${err.response.data.attemptId}/results`, { replace: true })
          return
        }
        setSaveState('error')
      }
    },
    [attempt, navigate]
  )

  const selectSingleOption = (questionId, optionId) => {
    const nextVal = { selectedOptionIds: [optionId], answerText: '' }
    setResponses(prev => ({ ...prev, [questionId]: nextVal }))
    persistResponse(questionId, nextVal)
  }

  const toggleMultiOption = (questionId, optionId) => {
    const cur = responses[questionId]?.selectedOptionIds || []
    const exists = cur.includes(optionId)
    const nextIds = exists ? cur.filter(x => x !== optionId) : [...cur, optionId]
    const nextVal = { selectedOptionIds: nextIds, answerText: '' }
    setResponses(prev => ({ ...prev, [questionId]: nextVal }))
    persistResponse(questionId, nextVal)
  }

  const updateShortAnswer = (questionId, text) => {
    const nextVal = { selectedOptionIds: [], answerText: text }
    setResponses(prev => ({ ...prev, [questionId]: nextVal }))
    setSaveState('saving')
    if (textSaveTimersRef.current[questionId]) {
      window.clearTimeout(textSaveTimersRef.current[questionId])
    }
    textSaveTimersRef.current[questionId] = window.setTimeout(() => {
      persistResponse(questionId, nextVal)
    }, 500)
  }

  const speakQuestion = (q, num) => {
    if (!speechSupported) {
      notify?.('Text-to-Speech is not available in this browser')
      return
    }
    if (speakingQid === q.id) {
      stopSpeech()
      return
    }
    window.speechSynthesis.cancel()
    const optPart = q.options?.length
      ? ' Options: ' + q.options.map((o, i) => `Option ${i + 1}: ${o.optionText}`).join('. ')
      : ''
    const u = new SpeechSynthesisUtterance(`Question ${num}. ${q.questionText}.${optPart}`)
    u.onend = () => setSpeakingQid(null)
    u.onerror = () => setSpeakingQid(null)
    setSpeakingQid(q.id)
    window.speechSynthesis.speak(u)
  }

  const isQuestionAnswered = q => {
    const r = responses[q.id]
    if (!r) return false
    if (q.questionType === 'short_answer') return Boolean(r.answerText && r.answerText.trim().length > 0)
    return Array.isArray(r.selectedOptionIds) && r.selectedOptionIds.length > 0
  }

  if (loading) {
    return (
      <div className="ae-quiz-loading" role="status" aria-busy="true">
        <div className="spinner" />
        <span>Loading assessment…</span>
      </div>
    )
  }

  if (error && !attempt && !quizInfo) {
    return (
      <div className="page-error" role="alert">
        <div><AlertCircle size={20} /></div>
        <p>{error}</p>
        <Link to="/quizzes" className="outline-btn small-btn">Back to Quizzes</Link>
      </div>
    )
  }

  // ---- PRE-START INSTRUCTIONS SCREEN ----
  if (!attempt && quizInfo) {
    const attemptLimitText =
      quizInfo.maxAttempts === 0
        ? 'Unlimited attempts'
        : `${quizInfo.attemptsUsed} of ${quizInfo.maxAttempts} attempts used`

    return (
      <div className="ae-quiz-page">
        <div className="ae-quiz-back-row">
          <Link to="/quizzes" className="text-link">
            <ArrowLeft size={15} aria-hidden="true" /> Back to Quizzes &amp; Assessments
          </Link>
        </div>

        <section className="ae-quiz-prestart-card" aria-labelledby="prestart-quiz-title">
          <div className="ae-quiz-card-badges" style={{ marginBottom: '0.6rem' }}>
            <QuizStatusPill status={quizInfo.studentStatus} />
            <DifficultyPill difficulty={quizInfo.difficulty} />
            <span className="ae-quiz-course-chip">
              <BookOpen size={12} aria-hidden="true" /> {quizInfo.courseTitle}
              {quizInfo.moduleNumber ? ` · Module ${quizInfo.moduleNumber}` : ''}
            </span>
          </div>

          <h1 id="prestart-quiz-title">{quizInfo.title}</h1>
          {quizInfo.description && <p className="ae-quiz-prestart-desc">{quizInfo.description}</p>}

          <dl className="ae-quiz-prestart-specs">
            <div>
              <dt>Questions</dt>
              <dd>{quizInfo.questionCount}</dd>
            </div>
            <div>
              <dt>Total Marks</dt>
              <dd>{quizInfo.totalMarks}</dd>
            </div>
            <div>
              <dt>Passing Score</dt>
              <dd>{quizInfo.passingPercentage}%</dd>
            </div>
            <div>
              <dt>Time Limit</dt>
              <dd>{quizInfo.durationMinutes ? `${quizInfo.durationMinutes} minutes` : 'Untimed'}</dd>
            </div>
            <div>
              <dt>Attempts</dt>
              <dd>{attemptLimitText}</dd>
            </div>
            <div>
              <dt>Deadline</dt>
              <dd>{formatQuizDateTime(quizInfo.dueDate)}</dd>
            </div>
          </dl>

          <div className="ae-quiz-instructions-box">
            <h2>Assessment Instructions</h2>
            <p>
              {quizInfo.instructions ||
                'Answer all questions carefully. Your responses are automatically saved as you progress. If a time limit is configured, the assessment will submit automatically when time expires.'}
            </p>
            <ul>
              <li>You can navigate freely between questions and revisit unanswered items before submitting.</li>
              <li>Short-answer questions are reviewed and graded by your instructor after submission.</li>
              {quizInfo.durationMinutes && (
                <li>Once started, the {quizInfo.durationMinutes}-minute countdown timer runs continuously even if you refresh.</li>
              )}
            </ul>
          </div>

          {error && <div className="form-error" role="alert">{error}</div>}

          <div className="ae-quiz-prestart-actions">
            {quizInfo.canStart ? (
              <button type="button" className="primary-btn" onClick={handleStartQuiz} disabled={starting}>
                <Play size={16} aria-hidden="true" />{' '}
                {starting ? 'Preparing Attempt…' : quizInfo.attemptsUsed > 0 ? 'Start New Attempt' : 'Begin Quiz Attempt'}
              </button>
            ) : (
              <div className="ae-quiz-blocked-note" role="status">
                <Lock size={16} aria-hidden="true" />
                <span>
                  {quizInfo.questionCount === 0
                    ? 'This quiz has no questions yet.'
                    : quizInfo.availability === 'upcoming'
                    ? `Opens on ${formatQuizDateTime(quizInfo.availableFrom)}.`
                    : quizInfo.availability === 'closed'
                    ? 'The deadline for this assessment has passed.'
                    : 'You have used all allowed attempts for this quiz.'}
                </span>
              </div>
            )}
            {quizInfo.latestAttemptId && (
              <Link to={`/quiz-attempts/${quizInfo.latestAttemptId}/results`} className="outline-btn">
                View Latest Results <ArrowRight size={15} aria-hidden="true" />
              </Link>
            )}
          </div>

          {quizInfo.attempts?.length > 0 && (
            <div className="ae-quiz-prev-attempts">
              <h3>Your Previous Attempts</h3>
              <ul>
                {quizInfo.attempts.map(a => (
                  <li key={a.id}>
                    <span>
                      <strong>Attempt #{a.attemptNumber}</strong> · {formatQuizDateTime(a.submittedAt)}
                    </span>
                    <span>
                      {a.resultsAvailable
                        ? `${a.obtainedMarks}/${a.totalMarks} (${a.percentage}%)`
                        : 'Pending release'}
                    </span>
                    <Link to={`/quiz-attempts/${a.id}/results`} className="text-link">
                      View Results
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    )
  }

  // ---- ACTIVE QUIZ ATTEMPT INTERFACE ----
  const questions = attempt.questions || []
  const answeredCount = questions.filter(isQuestionAnswered).length
  const unansweredIndices = questions
    .map((q, i) => (isQuestionAnswered(q) ? null : i))
    .filter(i => i !== null)
  const progressPct = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0
  const isAllLayout = attempt.quiz?.layoutMode === 'all'
  const urgentTimer = remainingSec !== null && remainingSec <= 300

  const renderQuestionBlock = (q, idx) => {
    const resp = responses[q.id] || { selectedOptionIds: [], answerText: '' }
    const isMulti = q.questionType === 'multiple_select' || (q.questionType === 'mcq' && q.allowMultipleCorrect)
    const typeHint =
      q.questionType === 'short_answer'
        ? 'Short Answer (Instructor Graded)'
        : isMulti
        ? 'Select all that apply'
        : q.questionType === 'true_false'
        ? 'True or False'
        : 'Select one answer'

    return (
      <article key={q.id} className="ae-quiz-attempt-q-card" aria-labelledby={`attempt-q-${q.id}`}>
        <div className="ae-quiz-attempt-q-head">
          <div className="ae-quiz-card-badges">
            <span className="ae-quiz-q-num">
              Question {idx + 1} of {questions.length}
            </span>
            <span className="ae-quiz-type-tag">{typeHint}</span>
            <span className="ae-quiz-marks-tag">
              {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
            </span>
          </div>
          <button
            type="button"
            className="outline-btn small-btn"
            onClick={() => speakQuestion(q, idx + 1)}
            aria-label={speakingQid === q.id ? 'Stop reading question' : `Read question ${idx + 1} aloud`}
          >
            {speakingQid === q.id ? (
              <>
                <Square size={13} aria-hidden="true" /> Stop
              </>
            ) : (
              <>
                <Volume2 size={13} aria-hidden="true" /> Listen
              </>
            )}
          </button>
        </div>

        <h2 id={`attempt-q-${q.id}`} className="ae-quiz-attempt-q-text">
          {q.questionText}
        </h2>

        {q.questionType === 'short_answer' ? (
          <div className="ae-quiz-field">
            <label htmlFor={`short-ans-${q.id}`}>Your Response</label>
            <textarea
              id={`short-ans-${q.id}`}
              rows={5}
              maxLength={4000}
              placeholder="Write your detailed answer here..."
              value={resp.answerText || ''}
              onChange={e => updateShortAnswer(q.id, e.target.value)}
            />
          </div>
        ) : (
          <fieldset className="ae-quiz-options-fieldset">
            <legend className="sr-only">Answer choices for question {idx + 1}</legend>
            {q.options.map((opt, oIdx) => {
              const checked = (resp.selectedOptionIds || []).includes(opt.id)
              return (
                <label key={opt.id} className={`ae-quiz-choice ${checked ? 'selected' : ''}`}>
                  <input
                    type={isMulti ? 'checkbox' : 'radio'}
                    name={`q-${q.id}`}
                    checked={checked}
                    onChange={() => (isMulti ? toggleMultiOption(q.id, opt.id) : selectSingleOption(q.id, opt.id))}
                  />
                  <span className="ae-quiz-choice-letter" aria-hidden="true">
                    {String.fromCharCode(65 + oIdx)}
                  </span>
                  <span className="ae-quiz-choice-text">{opt.optionText}</span>
                </label>
              )
            })}
          </fieldset>
        )}
      </article>
    )
  }

  return (
    <div className="ae-quiz-page ae-quiz-attempt-page">
      {/* Sticky Attempt Status Bar */}
      <header className="ae-quiz-attempt-bar">
        <div className="ae-quiz-attempt-title-wrap">
          <span className="ae-quiz-attempt-course">{attempt.quiz?.courseTitle} · Attempt #{attempt.attemptNumber}</span>
          <h1>{attempt.quiz?.title}</h1>
        </div>

        <div className="ae-quiz-attempt-controls">
          <span className={`ae-quiz-save-indicator ${saveState}`} aria-live="polite">
            {saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Save retry needed' : 'All changes saved'}
          </span>

          {remainingSec !== null && (
            <div
              className={`ae-quiz-timer ${urgentTimer ? 'urgent' : ''}`}
              role="timer"
              aria-label={`Time remaining ${formatCountdown(remainingSec)}`}
            >
              <Clock3 size={16} aria-hidden="true" />
              <span>{formatCountdown(remainingSec)}</span>
            </div>
          )}

          <button
            type="button"
            className="primary-btn small-btn"
            onClick={() => setConfirmOpen(true)}
            disabled={submitting}
          >
            <Send size={14} aria-hidden="true" /> Submit Quiz
          </button>
        </div>
      </header>

      {timerWarning && (
        <div className="ae-quiz-timer-alert" role="alert" aria-live="assertive">
          <AlertTriangle size={17} aria-hidden="true" />
          <span>{timerWarning}</span>
        </div>
      )}

      {error && <div className="form-error" role="alert">{error}</div>}

      {/* Progress bar */}
      <div className="ae-quiz-progress-strip">
        <div className="ae-quiz-progress-meta">
          <span>
            Answered <strong>{answeredCount}</strong> of <strong>{questions.length}</strong> questions
          </span>
          <span>{progressPct}% complete</span>
        </div>
        <div className="ae-mini-progress-bar" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {/* Main Attempt Layout: Question Area + Navigator Rail */}
      <div className="ae-quiz-attempt-layout">
        <div className="ae-quiz-attempt-main">
          {isAllLayout ? (
            <div className="ae-quiz-all-list">
              {questions.map((q, idx) => renderQuestionBlock(q, idx))}
            </div>
          ) : (
            <>
              {questions[currentIndex] && renderQuestionBlock(questions[currentIndex], currentIndex)}
              <div className="ae-quiz-step-nav">
                <button
                  type="button"
                  className="outline-btn"
                  disabled={currentIndex === 0}
                  onClick={() => {
                    stopSpeech()
                    setCurrentIndex(i => Math.max(0, i - 1))
                  }}
                >
                  <ArrowLeft size={15} aria-hidden="true" /> Previous Question
                </button>
                {currentIndex < questions.length - 1 ? (
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                      stopSpeech()
                      setCurrentIndex(i => Math.min(questions.length - 1, i + 1))
                    }}
                  >
                    Next Question <ArrowRight size={15} aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => setConfirmOpen(true)}
                  >
                    Review &amp; Submit <Send size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Accessible Question Navigator */}
        <aside className="ae-quiz-nav-panel" aria-label="Question navigation panel">
          <h3>Question Navigator</h3>
          <div className="ae-quiz-nav-legend">
            <span><i className="dot answered" aria-hidden="true" /> Answered ({answeredCount})</span>
            <span><i className="dot unanswered" aria-hidden="true" /> Unanswered ({questions.length - answeredCount})</span>
          </div>
          <nav className="ae-quiz-nav-grid" aria-label="Jump to question">
            {questions.map((q, idx) => {
              const answered = isQuestionAnswered(q)
              const isCurrent = !isAllLayout && idx === currentIndex
              return (
                <button
                  key={q.id}
                  type="button"
                  className={`ae-quiz-nav-btn ${answered ? 'answered' : 'unanswered'} ${isCurrent ? 'current' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-label={`Question ${idx + 1}, ${answered ? 'answered' : 'unanswered'}${isCurrent ? ', current' : ''}`}
                  onClick={() => {
                    stopSpeech()
                    if (isAllLayout) {
                      document.getElementById(`attempt-q-${q.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                    } else {
                      setCurrentIndex(idx)
                    }
                  }}
                >
                  <span>{idx + 1}</span>
                  {answered && <Check size={11} className="ae-quiz-nav-check" aria-hidden="true" />}
                </button>
              )
            })}
          </nav>

          <button
            type="button"
            className="primary-btn full"
            style={{ marginTop: '1rem' }}
            onClick={() => setConfirmOpen(true)}
            disabled={submitting}
          >
            Finish &amp; Submit
          </button>
        </aside>
      </div>

      {/* Submission Confirmation Modal */}
      {confirmOpen && (
        <div className="ae-modal-backdrop" role="presentation" onClick={() => !submitting && setConfirmOpen(false)}>
          <div
            className="ae-modal-dialog ae-quiz-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="submit-confirm-title"
            onClick={e => e.stopPropagation()}
          >
            <div className="ae-modal-head">
              <h3 id="submit-confirm-title">Submit Quiz Attempt?</h3>
              <button
                type="button"
                className="icon-button"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
                aria-label="Close submission confirmation"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="ae-quiz-confirm-body">
              <p>
                You have answered <strong>{answeredCount}</strong> of <strong>{questions.length}</strong> questions.
                Once submitted, you cannot change your answers for this attempt.
              </p>

              {unansweredIndices.length > 0 && (
                <div className="ae-quiz-unanswered-warn" role="alert">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <div>
                    <strong>{unansweredIndices.length} unanswered {unansweredIndices.length === 1 ? 'question' : 'questions'}:</strong>
                    <div className="ae-quiz-unanswered-jumps">
                      {unansweredIndices.map(idx => (
                        <button
                          key={idx}
                          type="button"
                          className="outline-btn small-btn"
                          onClick={() => {
                            setConfirmOpen(false)
                            if (!isAllLayout) setCurrentIndex(idx)
                          }}
                        >
                          Go to Q{idx + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="ae-modal-actions">
              <button
                type="button"
                className="outline-btn small-btn"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
              >
                Return to Quiz
              </button>
              <button
                type="button"
                className="primary-btn small-btn"
                onClick={() => submitAttempt(false)}
                disabled={submitting}
              >
                {submitting ? 'Submitting…' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function QuizResultsPage() {
  const { attemptId } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    setLoading(true)
    setError('')
    api
      .get(`/quiz-attempts/${attemptId}`)
      .then(res => {
        if (res.data.status === 'in_progress') {
          navigate(`/quizzes/${res.data.quiz?.id}/take`, { replace: true })
          return
        }
        setData(res.data)
      })
      .catch(err => setError(err.response?.data?.error || 'Could not load quiz results.'))
      .finally(() => setLoading(false))
  }, [attemptId, navigate])

  if (loading) {
    return (
      <div className="ae-quiz-loading" role="status" aria-busy="true">
        <div className="spinner" />
        <span>Loading your assessment results…</span>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="page-error" role="alert">
        <div><AlertCircle size={20} /></div>
        <p>{error || 'Results not found'}</p>
        <Link to="/quizzes" className="outline-btn small-btn">Back to Quizzes</Link>
      </div>
    )
  }

  return (
    <div className="ae-quiz-page">
      <div className="ae-quiz-back-row">
        <Link to="/quizzes" className="text-link">
          <ArrowLeft size={15} aria-hidden="true" /> Back to Quizzes &amp; Assessments
        </Link>
      </div>

      <section className="ae-quiz-results-hero" aria-labelledby="results-quiz-title">
        <div className="ae-quiz-results-left">
          <div className="ae-quiz-card-badges" style={{ marginBottom: '0.5rem' }}>
            <span className="ae-quiz-course-chip">
              <BookOpen size={12} aria-hidden="true" /> {data.courseTitle}
            </span>
            <span className="ae-quiz-type-tag">Attempt #{data.attemptNumber}</span>
            {data.requiresReview ? (
              <QuizStatusPill status="pending_review" />
            ) : data.resultsAvailable ? (
              data.passed ? (
                <span className="ae-quiz-pill tone-available">
                  <CheckCircle2 size={12} aria-hidden="true" /> Passed
                </span>
              ) : (
                <span className="ae-quiz-pill tone-fail">
                  <XCircle size={12} aria-hidden="true" /> Not Passed
                </span>
              )
            ) : (
              <span className="ae-quiz-pill tone-upcoming">
                <Lock size={12} aria-hidden="true" /> Pending Release
              </span>
            )}
          </div>

          <h1 id="results-quiz-title">{data.quizTitle}</h1>
          <div className="ae-quiz-meta-strip">
            <span>
              <CalendarDays size={13} aria-hidden="true" /> Submitted {formatQuizDateTime(data.submittedAt)}
            </span>
            <span>
              <Clock3 size={13} aria-hidden="true" /> Time taken: {formatDurationSecs(data.durationSeconds)}
            </span>
            <span>
              <Award size={13} aria-hidden="true" /> Passing score: {data.passingPercentage}%
            </span>
          </div>
        </div>

        {data.resultsAvailable ? (
          <div className={`ae-quiz-score-box ${data.requiresReview ? 'pending' : data.passed ? 'pass' : 'fail'}`}>
            <strong>{data.percentage}%</strong>
            <span>
              {data.obtainedMarks} / {data.totalMarks} marks
            </span>
            {data.requiresReview && <small>Provisional (short answers pending review)</small>}
          </div>
        ) : (
          <div className="ae-quiz-score-box pending">
            <Lock size={22} aria-hidden="true" />
            <span>Results Held</span>
          </div>
        )}
      </section>

      {!data.resultsAvailable && (
        <div className="ae-quiz-hold-banner" role="status">
          <Lock size={18} aria-hidden="true" />
          <div>
            <strong>Your attempt has been recorded safely.</strong>
            <p>{data.releaseReason}</p>
          </div>
        </div>
      )}

      {data.resultsAvailable && data.requiresReview && (
        <div className="ae-quiz-hold-banner" role="status">
          <HelpCircle size={18} aria-hidden="true" />
          <div>
            <strong>Short-answer responses awaiting instructor review</strong>
            <p>
              Automatically graded questions have been scored ({data.autoMarks} marks). Final pass/fail status will update once your instructor grades the short-answer questions.
            </p>
          </div>
        </div>
      )}

      {data.resultsAvailable && data.overallFeedback && (
        <section className="ae-quiz-panel" aria-labelledby="overall-feedback-heading">
          <h2 id="overall-feedback-heading">Instructor Feedback</h2>
          <p className="ae-quiz-feedback-copy">{data.overallFeedback}</p>
        </section>
      )}

      {/* Previous Attempts Switcher */}
      {data.previousAttempts?.length > 1 && (
        <section className="ae-quiz-panel" aria-label="Attempt history">
          <h2>Attempt History</h2>
          <div className="ae-quiz-attempt-chips">
            {data.previousAttempts.map(a => (
              <Link
                key={a.id}
                to={`/quiz-attempts/${a.id}/results`}
                className={`ae-quiz-attempt-chip ${Number(a.id) === Number(data.id) ? 'active' : ''}`}
              >
                <strong>Attempt #{a.attemptNumber}</strong>
                <span>{a.resultsAvailable ? `${a.percentage}%` : 'Held'}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Question Review (Only when permitted by quiz settings) */}
      {data.allowReview && data.review?.length > 0 ? (
        <section className="ae-quiz-panel" aria-labelledby="question-review-heading">
          <div className="ae-quiz-panel-head">
            <div>
              <h2 id="question-review-heading">Question Review</h2>
              <p>
                {data.showCorrectAnswers
                  ? 'Review your answers alongside correct solutions and explanations.'
                  : 'Review your submitted answers. Correct answer keys are hidden by instructor policy.'}
              </p>
            </div>
          </div>

          <div className="ae-quiz-q-list">
            {data.review.map(item => (
              <article key={item.questionId} className="ae-quiz-q-card">
                <div className="ae-quiz-q-head">
                  <div className="ae-quiz-card-badges">
                    <span className="ae-quiz-q-num">Q{item.index}</span>
                    {item.needsReview ? (
                      <QuizStatusPill status="pending_review" />
                    ) : item.isCorrect ? (
                      <span className="ae-quiz-pill tone-available">
                        <CheckCircle2 size={12} aria-hidden="true" /> Correct
                      </span>
                    ) : (
                      <span className="ae-quiz-pill tone-fail">
                        <XCircle size={12} aria-hidden="true" />{' '}
                        {item.marksAwarded > 0 ? 'Partial Credit' : 'Incorrect'}
                      </span>
                    )}
                  </div>
                  <span className="ae-quiz-marks-tag">
                    {item.marksAwarded !== null ? item.marksAwarded : '—'} / {item.maxMarks} marks
                  </span>
                </div>

                <p className="ae-quiz-q-text">{item.questionText}</p>

                {item.questionType === 'short_answer' ? (
                  <div className="ae-quiz-student-ans">
                    <strong>Your Submitted Response:</strong>
                    <p>{item.answerText || <em>(No answer submitted)</em>}</p>
                  </div>
                ) : (
                  <ul className="ae-quiz-opt-preview">
                    {item.options.map(opt => {
                      const showCorr = data.showCorrectAnswers && opt.isCorrect
                      const showWrong = data.showCorrectAnswers && opt.selected && !opt.isCorrect
                      return (
                        <li
                          key={opt.id}
                          className={`${showCorr ? 'correct' : ''} ${showWrong ? 'wrong' : ''} ${
                            opt.selected && !data.showCorrectAnswers ? 'selected-neutral' : ''
                          }`}
                        >
                          {opt.selected ? (
                            showWrong ? <XCircle size={15} /> : <CheckCircle2 size={15} />
                          ) : (
                            <span className="ae-quiz-opt-dot" />
                          )}
                          <span>{opt.optionText}</span>
                          {opt.selected && <b className="ae-quiz-selected-tag">Your answer</b>}
                          {showCorr && <b className="ae-quiz-correct-label">Correct</b>}
                        </li>
                      )
                    })}
                  </ul>
                )}

                {item.graderFeedback && (
                  <div className="ae-quiz-explanation-box grader">
                    <strong>Instructor Feedback:</strong> {item.graderFeedback}
                  </div>
                )}

                {data.showCorrectAnswers && item.explanation && (
                  <div className="ae-quiz-explanation-box">
                    <strong>Explanation:</strong> {item.explanation}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      ) : data.resultsAvailable ? (
        <div className="ae-quiz-hold-banner" role="status">
          <Lock size={18} aria-hidden="true" />
          <div>
            <strong>Question review is disabled for this assessment</strong>
            <p>Your instructor has restricted question-by-question review for this quiz.</p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
