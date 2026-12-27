// ==========================================================================
// AccessEase Quiz & Assessment System + Persistent Notifications Backend
// Integrates with existing SQLite (sql.js), Auth, Courses, and Calendar
// ==========================================================================

const QUIZ_DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced']
const QUESTION_TYPES = ['mcq', 'true_false', 'multiple_select', 'short_answer']
const RESULT_RELEASE_MODES = ['immediate', 'after_grading', 'after_due_date', 'manual']
const LAYOUT_MODES = ['single', 'all']

const round2 = num => Math.round((Number(num) || 0) * 100) / 100

const toLocalNowMinute = () => {
  const d = new Date()
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

const parseLocalDateTimeMs = str => {
  if (!str) return null
  const m = String(str).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  if (!m) return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])).getTime()
}

const computeDeadlineSlot = dueDateStr => {
  // Produces a 1-hour calendar event window ending at dueDateStr (same day)
  const m = String(dueDateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  if (!m) return null
  const datePart = `${m[1]}-${m[2]}-${m[3]}`
  const hh = Number(m[4])
  const mm = Number(m[5])
  const totalMins = hh * 60 + mm
  const p = n => String(n).padStart(2, '0')
  if (totalMins >= 60) {
    const startMins = totalMins - 60
    return {
      startTime: `${datePart}T${p(Math.floor(startMins / 60))}:${p(startMins % 60)}`,
      endTime: `${datePart}T${p(hh)}:${p(mm)}`
    }
  }
  const endMins = Math.min(23 * 60 + 59, totalMins + 30)
  const startMins = totalMins === endMins ? Math.max(0, totalMins - 30) : totalMins
  return {
    startTime: `${datePart}T${p(Math.floor(startMins / 60))}:${p(startMins % 60)}`,
    endTime: `${datePart}T${p(Math.floor(endMins / 60))}:${p(endMins % 60)}`
  }
}

const shuffleArray = arr => {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function initQuizSchema({ run, one, ensureColumn }) {
  const hadQuizzes = !!one("SELECT name FROM sqlite_master WHERE type='table' AND name='quizzes'")
  const hadNotifications = !!one("SELECT name FROM sqlite_master WHERE type='table' AND name='notifications'")

  ensureColumn('calendar_events', 'quiz_id', 'INTEGER')
  run(`CREATE INDEX IF NOT EXISTS idx_calendar_events_quiz_id ON calendar_events(quiz_id)`)

  run(`CREATE TABLE IF NOT EXISTS quizzes(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    module_number INTEGER,
    module_title TEXT DEFAULT '',
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    instructions TEXT DEFAULT '',
    difficulty TEXT NOT NULL DEFAULT 'Intermediate',
    status TEXT NOT NULL DEFAULT 'Draft',
    duration_minutes INTEGER,
    total_marks REAL NOT NULL DEFAULT 0,
    passing_percentage REAL NOT NULL DEFAULT 60,
    max_attempts INTEGER NOT NULL DEFAULT 1,
    available_from TEXT,
    due_date TEXT,
    randomize_questions INTEGER NOT NULL DEFAULT 0,
    layout_mode TEXT NOT NULL DEFAULT 'single',
    result_release TEXT NOT NULL DEFAULT 'immediate',
    allow_review INTEGER NOT NULL DEFAULT 1,
    show_correct_answers INTEGER NOT NULL DEFAULT 1,
    created_by INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(course_id) REFERENCES courses(id) ON DELETE CASCADE,
    FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE SET NULL
  )`)
  run(`CREATE INDEX IF NOT EXISTS idx_quizzes_course_id ON quizzes(course_id)`)
  run(`CREATE INDEX IF NOT EXISTS idx_quizzes_status ON quizzes(status)`)
  run(`CREATE INDEX IF NOT EXISTS idx_quizzes_due_date ON quizzes(due_date)`)

  run(`CREATE TABLE IF NOT EXISTS quiz_questions(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL,
    question_type TEXT NOT NULL DEFAULT 'mcq',
    question_text TEXT NOT NULL,
    marks REAL NOT NULL DEFAULT 1,
    difficulty TEXT NOT NULL DEFAULT 'Intermediate',
    explanation TEXT DEFAULT '',
    expected_answers TEXT DEFAULT '[]',
    allow_multiple_correct INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
  )`)
  run(`CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz_id ON quiz_questions(quiz_id)`)

  run(`CREATE TABLE IF NOT EXISTS quiz_options(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id INTEGER NOT NULL,
    option_text TEXT NOT NULL,
    is_correct INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY(question_id) REFERENCES quiz_questions(id) ON DELETE CASCADE
  )`)
  run(`CREATE INDEX IF NOT EXISTS idx_quiz_options_question_id ON quiz_options(question_id)`)

  run(`CREATE TABLE IF NOT EXISTS quiz_attempts(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    attempt_number INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'in_progress',
    question_order TEXT DEFAULT '[]',
    started_at TEXT NOT NULL,
    expires_at TEXT,
    submitted_at TEXT,
    duration_seconds INTEGER DEFAULT 0,
    auto_marks REAL NOT NULL DEFAULT 0,
    manual_marks REAL NOT NULL DEFAULT 0,
    obtained_marks REAL NOT NULL DEFAULT 0,
    total_marks REAL NOT NULL DEFAULT 0,
    percentage REAL NOT NULL DEFAULT 0,
    passed INTEGER,
    requires_review INTEGER NOT NULL DEFAULT 0,
    results_released INTEGER NOT NULL DEFAULT 0,
    overall_feedback TEXT DEFAULT '',
    graded_by INTEGER,
    graded_at TEXT,
    FOREIGN KEY(quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(graded_by) REFERENCES users(id) ON DELETE SET NULL
  )`)
  run(`CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_user ON quiz_attempts(quiz_id, user_id)`)
  run(`CREATE INDEX IF NOT EXISTS idx_quiz_attempts_status ON quiz_attempts(status)`)

  run(`CREATE TABLE IF NOT EXISTS quiz_responses(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    attempt_id INTEGER NOT NULL,
    question_id INTEGER NOT NULL,
    selected_option_ids TEXT DEFAULT '[]',
    answer_text TEXT DEFAULT '',
    is_correct INTEGER,
    marks_awarded REAL,
    max_marks REAL NOT NULL DEFAULT 1,
    needs_review INTEGER NOT NULL DEFAULT 0,
    grader_feedback TEXT DEFAULT '',
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(attempt_id, question_id),
    FOREIGN KEY(attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    FOREIGN KEY(question_id) REFERENCES quiz_questions(id) ON DELETE CASCADE
  )`)
  run(`CREATE INDEX IF NOT EXISTS idx_quiz_responses_attempt_id ON quiz_responses(attempt_id)`)

  run(`CREATE TABLE IF NOT EXISTS notifications(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT DEFAULT '',
    link TEXT DEFAULT '',
    course_title TEXT DEFAULT '',
    dedupe_key TEXT,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`)
  run(`CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read)`)
  run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedupe ON notifications(user_id, dedupe_key)`)

  return !hadQuizzes || !hadNotifications
}

export function deleteCourseQuizData(cid, { run }) {
  run('DELETE FROM calendar_events WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id=?)', [cid])
  run('DELETE FROM quiz_responses WHERE attempt_id IN (SELECT id FROM quiz_attempts WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id=?))', [cid])
  run('DELETE FROM quiz_attempts WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id=?)', [cid])
  run('DELETE FROM quiz_options WHERE question_id IN (SELECT id FROM quiz_questions WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id=?))', [cid])
  run('DELETE FROM quiz_questions WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id=?)', [cid])
  run('DELETE FROM quizzes WHERE course_id=?', [cid])
}

export function registerQuizAndNotificationRoutes(app, deps) {
  const { run, all, one, id, save, auth, admin, parseJsonSafe, normalizeEventDateTime } = deps

  // ---- Notification Helpers (Deduplicated) ----
  const createNotification = ({ userId, type, title, message = '', link = '', courseTitle = '', dedupeKey = null }) => {
    if (!userId || !title) return
    if (dedupeKey) {
      run(
        `INSERT OR IGNORE INTO notifications(user_id, type, title, message, link, course_title, dedupe_key, is_read, created_at)
         VALUES(?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP)`,
        [userId, type, title, message, link, courseTitle, dedupeKey]
      )
    } else {
      run(
        `INSERT INTO notifications(user_id, type, title, message, link, course_title, dedupe_key, is_read, created_at)
         VALUES(?, ?, ?, ?, ?, ?, NULL, 0, CURRENT_TIMESTAMP)`,
        [userId, type, title, message, link, courseTitle]
      )
    }
  }

  const notifyEnrolledStudents = (courseId, payloadBuilder) => {
    const students = all(
      `SELECT DISTINCT u.id
       FROM enrollments e
       JOIN users u ON u.id = e.user_id
       WHERE e.course_id = ? AND u.status = 'active' AND u.role = 'student'`,
      [courseId]
    )
    for (const s of students) {
      const payload = payloadBuilder(s.id)
      if (payload) createNotification({ userId: s.id, ...payload })
    }
  }

  const notifyAdmins = payloadBuilder => {
    const admins = all("SELECT id FROM users WHERE role='admin' AND status='active'")
    for (const a of admins) {
      const payload = payloadBuilder(a.id)
      if (payload) createNotification({ userId: a.id, ...payload })
    }
  }

  const ensureUpcomingDeadlineNotifications = user => {
    if (!user || user.role !== 'student') return false
    const nowMs = Date.now()
    const in48hMs = nowMs + 48 * 60 * 60 * 1000
    const quizzes = all(
      `SELECT q.id, q.title, q.due_date, c.title AS courseTitle
       FROM quizzes q
       JOIN courses c ON c.id = q.course_id
       JOIN enrollments e ON e.course_id = q.course_id AND e.user_id = ?
       WHERE q.status = 'Published' AND q.due_date IS NOT NULL AND q.due_date != ''`,
      [user.id]
    )
    let inserted = false
    for (const q of quizzes) {
      const dueMs = parseLocalDateTimeMs(q.due_date)
      if (!dueMs || dueMs <= nowMs || dueMs > in48hMs) continue
      const hasSubmitted = !!one(
        `SELECT id FROM quiz_attempts WHERE quiz_id=? AND user_id=? AND status != 'in_progress' LIMIT 1`,
        [q.id, user.id]
      )
      if (hasSubmitted) continue
      const dedupeKey = `quiz_deadline_soon_${q.id}_${q.due_date}`
      const existing = one('SELECT id FROM notifications WHERE user_id=? AND dedupe_key=?', [user.id, dedupeKey])
      if (!existing) {
        createNotification({
          userId: user.id,
          type: 'quiz_deadline_soon',
          title: `Upcoming quiz deadline: ${q.title}`,
          message: `Due ${q.due_date.replace('T', ' ')}`,
          link: `/quizzes/${q.id}/take`,
          courseTitle: q.courseTitle || '',
          dedupeKey
        })
        inserted = true
      }
    }
    if (inserted) save()
    return inserted
  }

  // ---- Calendar Synchronization Helper ----
  const syncQuizCalendarEvent = (quizRow, actorUserId) => {
    if (!quizRow) return
    const existingCal = one('SELECT id FROM calendar_events WHERE quiz_id=?', [quizRow.id])
    const shouldHaveEvent = quizRow.status === 'Published' && Boolean(quizRow.due_date)
    if (!shouldHaveEvent) {
      if (existingCal) {
        run('DELETE FROM calendar_events WHERE quiz_id=?', [quizRow.id])
      }
      return
    }
    const slot = computeDeadlineSlot(quizRow.due_date)
    if (!slot) return
    const description = [
      quizRow.description || '',
      quizRow.duration_minutes ? `Time limit: ${quizRow.duration_minutes} min.` : 'Untimed assessment.',
      `Passing score: ${quizRow.passing_percentage}%.`
    ]
      .filter(Boolean)
      .join(' ')

    if (existingCal) {
      run(
        `UPDATE calendar_events
         SET title=?, description=?, event_type='Quiz', start_time=?, end_time=?, course_id=?, is_course_wide=1, updated_at=CURRENT_TIMESTAMP
         WHERE id=?`,
        [quizRow.title, description, slot.startTime, slot.endTime, quizRow.course_id, existingCal.id]
      )
    } else {
      run(
        `INSERT INTO calendar_events(title, description, event_type, start_time, end_time, course_id, user_id, is_course_wide, quiz_id, created_at, updated_at)
         VALUES(?, ?, 'Quiz', ?, ?, ?, ?, 1, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [
          quizRow.title,
          description,
          slot.startTime,
          slot.endTime,
          quizRow.course_id,
          actorUserId || quizRow.created_by || 1,
          quizRow.id
        ]
      )
    }
  }

  // ---- Quiz Query & Formatting Helpers ----
  const getQuizRow = quizId =>
    one(
      `SELECT q.*, c.title AS courseTitle, c.category AS courseCategory,
        (SELECT COUNT(*) FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS questionCount,
        (SELECT COALESCE(SUM(qq.marks), 0) FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS questionMarksSum
       FROM quizzes q
       JOIN courses c ON c.id = q.course_id
       WHERE q.id = ?`,
      [quizId]
    )

  const getQuizQuestionsWithOptions = (quizId, includeAnswers = false) => {
    const questions = all(
      `SELECT * FROM quiz_questions WHERE quiz_id=? ORDER BY position ASC, id ASC`,
      [quizId]
    )
    return questions.map(q => {
      const opts = all(
        `SELECT id, question_id, option_text, is_correct, position FROM quiz_options WHERE question_id=? ORDER BY position ASC, id ASC`,
        [q.id]
      ).map(o =>
        includeAnswers
          ? { id: o.id, optionText: o.option_text, isCorrect: Number(o.is_correct) === 1, position: o.position }
          : { id: o.id, optionText: o.option_text, position: o.position }
      )
      const base = {
        id: q.id,
        quizId: q.quiz_id,
        questionType: q.question_type,
        questionText: q.question_text,
        marks: Number(q.marks) || 1,
        difficulty: q.difficulty || 'Intermediate',
        allowMultipleCorrect: Number(q.allow_multiple_correct) === 1,
        position: q.position,
        options: opts
      }
      if (includeAnswers) {
        base.explanation = q.explanation || ''
        base.expectedAnswers = parseJsonSafe(q.expected_answers, [])
      }
      return base
    })
  }

  const effectiveTotalMarks = quizRow => {
    const qSum = round2(quizRow.questionMarksSum || 0)
    if (qSum > 0) return qSum
    return round2(quizRow.total_marks || 0)
  }

  const isResultReleasedForStudent = (quizRow, attemptRow) => {
    if (!attemptRow || attemptRow.status === 'in_progress') return false
    if (Number(attemptRow.results_released) === 1) return true
    const policy = quizRow.result_release || 'immediate'
    if (policy === 'immediate') return true
    if (policy === 'after_grading') return Number(attemptRow.requires_review) === 0
    if (policy === 'after_due_date') {
      if (!quizRow.due_date) return Number(attemptRow.requires_review) === 0
      const dueMs = parseLocalDateTimeMs(quizRow.due_date)
      return Boolean(dueMs && Date.now() >= dueMs)
    }
    return false // 'manual'
  }

  const computeAvailabilityState = quizRow => {
    const nowStr = toLocalNowMinute()
    if (quizRow.status !== 'Published') return 'draft'
    if (quizRow.available_from && nowStr < quizRow.available_from) return 'upcoming'
    if (quizRow.due_date && nowStr > quizRow.due_date) return 'closed'
    return 'available'
  }

  const formatQuizSummary = (quizRow, user) => {
    const userAttempts = all(
      `SELECT * FROM quiz_attempts WHERE quiz_id=? AND user_id=? ORDER BY attempt_number DESC, id DESC`,
      [quizRow.id, user.id]
    )
    const activeAttempt = userAttempts.find(a => a.status === 'in_progress') || null
    const submittedAttempts = userAttempts.filter(a => a.status !== 'in_progress')
    const releasedAttempts = submittedAttempts.filter(a => user.role === 'admin' || isResultReleasedForStudent(quizRow, a))
    const bestAttempt = releasedAttempts.reduce((best, cur) => (!best || cur.percentage > best.percentage ? cur : best), null)
    const latestSubmitted = submittedAttempts[0] || null

    const availability = computeAvailabilityState(quizRow)
    const maxAttempts = Number(quizRow.max_attempts ?? 1)
    const attemptsUsed = submittedAttempts.length
    const attemptsRemaining = maxAttempts === 0 ? null : Math.max(0, maxAttempts - attemptsUsed)
    const hasQuestions = Number(quizRow.questionCount || 0) > 0

    let studentStatus = availability
    if (activeAttempt) {
      studentStatus = 'in_progress'
    } else if (submittedAttempts.some(a => a.status === 'pending_review')) {
      studentStatus = 'pending_review'
    } else if (submittedAttempts.length > 0 && (attemptsRemaining === 0 || availability === 'closed')) {
      studentStatus = 'completed'
    } else if (submittedAttempts.length > 0) {
      studentStatus = 'completed'
    }

    const canStart =
      quizRow.status === 'Published' &&
      hasQuestions &&
      (Boolean(activeAttempt) || (availability === 'available' && (maxAttempts === 0 || attemptsUsed < maxAttempts)))

    return {
      id: quizRow.id,
      courseId: quizRow.course_id,
      courseTitle: quizRow.courseTitle,
      courseCategory: quizRow.courseCategory,
      moduleNumber: quizRow.module_number || null,
      moduleTitle: quizRow.module_title || '',
      title: quizRow.title,
      description: quizRow.description || '',
      instructions: quizRow.instructions || '',
      difficulty: quizRow.difficulty || 'Intermediate',
      status: quizRow.status,
      durationMinutes: quizRow.duration_minutes ? Number(quizRow.duration_minutes) : null,
      totalMarks: effectiveTotalMarks(quizRow),
      configuredTotalMarks: round2(quizRow.total_marks || 0),
      questionCount: Number(quizRow.questionCount || 0),
      passingPercentage: Number(quizRow.passing_percentage ?? 60),
      maxAttempts,
      availableFrom: quizRow.available_from || null,
      dueDate: quizRow.due_date || null,
      randomizeQuestions: Number(quizRow.randomize_questions) === 1,
      layoutMode: quizRow.layout_mode || 'single',
      resultRelease: quizRow.result_release || 'immediate',
      allowReview: Number(quizRow.allow_review) === 1,
      showCorrectAnswers: Number(quizRow.show_correct_answers) === 1,
      availability,
      studentStatus,
      canStart,
      attemptsUsed,
      attemptsRemaining,
      activeAttemptId: activeAttempt?.id || null,
      latestAttemptId: latestSubmitted?.id || null,
      latestAttemptStatus: latestSubmitted?.status || null,
      bestScore: bestAttempt
        ? {
            obtainedMarks: round2(bestAttempt.obtained_marks),
            totalMarks: round2(bestAttempt.total_marks),
            percentage: round2(bestAttempt.percentage),
            passed: bestAttempt.passed === 1 ? true : bestAttempt.passed === 0 ? false : null
          }
        : null,
      createdAt: quizRow.created_at,
      updatedAt: quizRow.updated_at
    }
  }

  // ---- Server-Side Evaluation Engine ----
  const evaluateAndFinalizeAttempt = (attemptId, incomingResponses = null, autoExpired = false) => {
    const attempt = one('SELECT * FROM quiz_attempts WHERE id=?', [attemptId])
    if (!attempt) return null
    if (attempt.status !== 'in_progress') return attempt

    const quizRow = getQuizRow(attempt.quiz_id)
    if (!quizRow) return null
    const questions = getQuizQuestionsWithOptions(quizRow.id, true)

    // Merge incoming responses if provided
    if (incomingResponses && typeof incomingResponses === 'object') {
      const entries = Array.isArray(incomingResponses)
        ? incomingResponses
        : Object.entries(incomingResponses).map(([qid, val]) => ({ questionId: Number(qid), ...val }))
      for (const item of entries) {
        const q = questions.find(x => x.id === Number(item.questionId))
        if (!q) continue
        const selectedIds = Array.isArray(item.selectedOptionIds)
          ? item.selectedOptionIds.map(Number).filter(n => q.options.some(o => o.id === n))
          : []
        const answerText = typeof item.answerText === 'string' ? item.answerText.slice(0, 4000) : ''
        run(
          `INSERT INTO quiz_responses(attempt_id, question_id, selected_option_ids, answer_text, max_marks, updated_at)
           VALUES(?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
           ON CONFLICT(attempt_id, question_id) DO UPDATE SET
             selected_option_ids=excluded.selected_option_ids,
             answer_text=excluded.answer_text,
             max_marks=excluded.max_marks,
             updated_at=CURRENT_TIMESTAMP`,
          [attempt.id, q.id, JSON.stringify(selectedIds), answerText, q.marks]
        )
      }
    }

    let autoMarks = 0
    let totalMarks = 0
    let hasManualPending = false

    for (const q of questions) {
      totalMarks += q.marks
      const resp = one('SELECT * FROM quiz_responses WHERE attempt_id=? AND question_id=?', [attempt.id, q.id])
      const selectedIds = parseJsonSafe(resp?.selected_option_ids, []).map(Number)
      const answerText = resp?.answer_text || ''

      if (q.questionType === 'short_answer') {
        // Short-answer questions ALWAYS require manual instructor review — never auto-award unreliable full marks
        hasManualPending = true
        run(
          `INSERT INTO quiz_responses(attempt_id, question_id, selected_option_ids, answer_text, is_correct, marks_awarded, max_marks, needs_review, updated_at)
           VALUES(?, ?, '[]', ?, NULL, NULL, ?, 1, CURRENT_TIMESTAMP)
           ON CONFLICT(attempt_id, question_id) DO UPDATE SET
             is_correct=NULL,
             marks_awarded=NULL,
             max_marks=excluded.max_marks,
             needs_review=1,
             updated_at=CURRENT_TIMESTAMP`,
          [attempt.id, q.id, answerText, q.marks]
        )
        continue
      }

      const correctIds = q.options.filter(o => o.isCorrect).map(o => o.id)
      let awarded = 0
      let isCorrect = 0

      if (q.questionType === 'multiple_select' || (q.questionType === 'mcq' && q.allowMultipleCorrect)) {
        const uniqueSel = Array.from(new Set(selectedIds))
        const correctPicked = uniqueSel.filter(idVal => correctIds.includes(idVal)).length
        const wrongPicked = uniqueSel.filter(idVal => !correctIds.includes(idVal)).length
        if (correctIds.length > 0) {
          if (correctPicked === correctIds.length && wrongPicked === 0) {
            awarded = q.marks
            isCorrect = 1
          } else {
            const net = Math.max(0, correctPicked - wrongPicked)
            awarded = round2((net / correctIds.length) * q.marks)
            isCorrect = 0
          }
        }
      } else {
        // Single-answer MCQ or True/False
        if (selectedIds.length === 1 && correctIds.length === 1 && selectedIds[0] === correctIds[0]) {
          awarded = q.marks
          isCorrect = 1
        }
      }

      autoMarks += awarded
      run(
        `INSERT INTO quiz_responses(attempt_id, question_id, selected_option_ids, answer_text, is_correct, marks_awarded, max_marks, needs_review, updated_at)
         VALUES(?, ?, ?, '', ?, ?, ?, 0, CURRENT_TIMESTAMP)
         ON CONFLICT(attempt_id, question_id) DO UPDATE SET
           is_correct=excluded.is_correct,
           marks_awarded=excluded.marks_awarded,
           max_marks=excluded.max_marks,
           needs_review=0,
           updated_at=CURRENT_TIMESTAMP`,
        [attempt.id, q.id, JSON.stringify(selectedIds), isCorrect, awarded, q.marks]
      )
    }

    autoMarks = round2(autoMarks)
    totalMarks = round2(totalMarks)
    const nowIso = new Date().toISOString()
    const startedMs = new Date(attempt.started_at).getTime()
    const rawDuration = Number.isFinite(startedMs) ? Math.max(1, Math.round((Date.now() - startedMs) / 1000)) : 0
    const maxAllowedSec = quizRow.duration_minutes ? Number(quizRow.duration_minutes) * 60 : null
    const durationSeconds = maxAllowedSec ? Math.min(rawDuration, maxAllowedSec) : rawDuration

    const status = hasManualPending ? 'pending_review' : 'graded'
    const obtainedMarks = autoMarks
    const percentage = totalMarks > 0 ? round2((obtainedMarks / totalMarks) * 100) : 0
    const passed = hasManualPending ? null : percentage >= Number(quizRow.passing_percentage ?? 60) ? 1 : 0
    const immediateRelease = quizRow.result_release === 'immediate' || (quizRow.result_release === 'after_grading' && !hasManualPending)

    run(
      `UPDATE quiz_attempts
       SET status=?, submitted_at=?, duration_seconds=?, auto_marks=?, manual_marks=0, obtained_marks=?, total_marks=?, percentage=?, passed=?, requires_review=?, results_released=?
       WHERE id=?`,
      [
        status,
        nowIso,
        durationSeconds,
        autoMarks,
        obtainedMarks,
        totalMarks,
        percentage,
        passed,
        hasManualPending ? 1 : 0,
        immediateRelease ? 1 : 0,
        attempt.id
      ]
    )

    // Notifications
    createNotification({
      userId: attempt.user_id,
      type: 'quiz_submitted',
      title: `Submitted: ${quizRow.title}`,
      message: autoExpired
        ? 'Your quiz attempt was automatically submitted when the timer expired.'
        : hasManualPending
        ? 'Your attempt was submitted and is awaiting instructor review for short-answer questions.'
        : 'Your quiz attempt has been submitted and evaluated.',
      link: `/quiz-attempts/${attempt.id}/results`,
      courseTitle: quizRow.courseTitle || '',
      dedupeKey: `quiz_submitted_${attempt.id}`
    })

    if (!hasManualPending && immediateRelease) {
      createNotification({
        userId: attempt.user_id,
        type: 'quiz_results',
        title: `Results ready: ${quizRow.title}`,
        message: `You scored ${obtainedMarks}/${totalMarks} (${percentage}%) — ${passed ? 'Passed' : 'Not Passed'}.`,
        link: `/quiz-attempts/${attempt.id}/results`,
        courseTitle: quizRow.courseTitle || '',
        dedupeKey: `quiz_results_${attempt.id}`
      })
    }

    if (hasManualPending) {
      const student = one('SELECT name FROM users WHERE id=?', [attempt.user_id])
      notifyAdmins(adminId => ({
        type: 'grading_feedback',
        title: `Review needed: ${quizRow.title}`,
        message: `${student?.name || 'A student'} submitted short-answer responses awaiting manual grading.`,
        link: `/quiz-attempts/${attempt.id}/grade`,
        courseTitle: quizRow.courseTitle || '',
        dedupeKey: `admin_review_${attempt.id}_${adminId}`
      }))
    }

    save()
    return one('SELECT * FROM quiz_attempts WHERE id=?', [attempt.id])
  }

  const checkAndAutoExpireAttempt = attemptRow => {
    if (!attemptRow || attemptRow.status !== 'in_progress') return attemptRow
    if (attemptRow.expires_at && Date.now() >= new Date(attemptRow.expires_at).getTime()) {
      return evaluateAndFinalizeAttempt(attemptRow.id, null, true)
    }
    return attemptRow
  }

  const buildAttemptResultPayload = (attemptRow, quizRow, viewerUser) => {
    const isAdmin = viewerUser.role === 'admin'
    const released = isAdmin || isResultReleasedForStudent(quizRow, attemptRow)
    const allowReview = isAdmin || (released && Number(quizRow.allow_review) === 1)
    const showCorrect = isAdmin || (allowReview && Number(quizRow.show_correct_answers) === 1)

    const student = one('SELECT id, name, email FROM users WHERE id=?', [attemptRow.user_id])
    const allUserAttempts = all(
      `SELECT id, attempt_number, status, obtained_marks, total_marks, percentage, passed, submitted_at, requires_review, results_released
       FROM quiz_attempts
       WHERE quiz_id=? AND user_id=? AND status != 'in_progress'
       ORDER BY attempt_number DESC`,
      [quizRow.id, attemptRow.user_id]
    ).map(a => {
      const aReleased = isAdmin || isResultReleasedForStudent(quizRow, a)
      return {
        id: a.id,
        attemptNumber: a.attempt_number,
        status: a.status,
        submittedAt: a.submitted_at,
        resultsAvailable: aReleased,
        obtainedMarks: aReleased ? round2(a.obtained_marks) : null,
        totalMarks: aReleased ? round2(a.total_marks) : null,
        percentage: aReleased ? round2(a.percentage) : null,
        passed: aReleased ? (a.passed === 1 ? true : a.passed === 0 ? false : null) : null
      }
    })

    let releaseReason = ''
    if (!released) {
      if (quizRow.result_release === 'after_grading') {
        releaseReason = 'Results will be released once your instructor finishes reviewing short-answer responses.'
      } else if (quizRow.result_release === 'after_due_date') {
        releaseReason = `Results will be released after the quiz deadline (${quizRow.due_date?.replace('T', ' ') || 'scheduled deadline'}).`
      } else {
        releaseReason = 'Results will be available once released by your instructor.'
      }
    }

    let reviewItems = []
    if (allowReview) {
      const questions = getQuizQuestionsWithOptions(quizRow.id, true)
      const order = parseJsonSafe(attemptRow.question_order, [])
      const orderedQuestions = order.length
        ? order.map(qid => questions.find(q => q.id === Number(qid))).filter(Boolean)
        : questions
      // Append any questions added later just in case
      for (const q of questions) {
        if (!orderedQuestions.some(oq => oq.id === q.id)) orderedQuestions.push(q)
      }

      reviewItems = orderedQuestions.map((q, idx) => {
        const resp = one('SELECT * FROM quiz_responses WHERE attempt_id=? AND question_id=?', [attemptRow.id, q.id])
        const selectedOptionIds = parseJsonSafe(resp?.selected_option_ids, []).map(Number)
        return {
          index: idx + 1,
          questionId: q.id,
          questionType: q.questionType,
          questionText: q.questionText,
          difficulty: q.difficulty,
          maxMarks: q.marks,
          marksAwarded: resp?.marks_awarded !== null && resp?.marks_awarded !== undefined ? round2(resp.marks_awarded) : null,
          isCorrect: resp?.is_correct === 1 ? true : resp?.is_correct === 0 ? false : null,
          needsReview: Number(resp?.needs_review) === 1,
          selectedOptionIds,
          answerText: resp?.answer_text || '',
          graderFeedback: resp?.grader_feedback || '',
          explanation: showCorrect ? q.explanation || '' : '',
          expectedAnswers: isAdmin ? q.expectedAnswers : showCorrect ? q.expectedAnswers : [],
          options: q.options.map(o => ({
            id: o.id,
            optionText: o.optionText,
            selected: selectedOptionIds.includes(o.id),
            ...(showCorrect ? { isCorrect: o.isCorrect } : {})
          }))
        }
      })
    }

    return {
      id: attemptRow.id,
      quizId: quizRow.id,
      quizTitle: quizRow.title,
      courseId: quizRow.course_id,
      courseTitle: quizRow.courseTitle,
      moduleNumber: quizRow.module_number || null,
      moduleTitle: quizRow.module_title || '',
      student: student ? { id: student.id, name: student.name, email: student.email } : null,
      attemptNumber: attemptRow.attempt_number,
      status: attemptRow.status,
      startedAt: attemptRow.started_at,
      submittedAt: attemptRow.submitted_at,
      durationSeconds: Number(attemptRow.duration_seconds || 0),
      passingPercentage: Number(quizRow.passing_percentage ?? 60),
      requiresReview: Number(attemptRow.requires_review) === 1,
      resultsAvailable: released,
      releaseReason,
      allowReview,
      showCorrectAnswers: showCorrect,
      obtainedMarks: released ? round2(attemptRow.obtained_marks) : null,
      autoMarks: released ? round2(attemptRow.auto_marks) : null,
      manualMarks: released ? round2(attemptRow.manual_marks) : null,
      totalMarks: round2(attemptRow.total_marks || effectiveTotalMarks(quizRow)),
      percentage: released ? round2(attemptRow.percentage) : null,
      passed: released ? (attemptRow.passed === 1 ? true : attemptRow.passed === 0 ? false : null) : null,
      overallFeedback: released ? attemptRow.overall_feedback || '' : '',
      gradedAt: attemptRow.graded_at || null,
      previousAttempts: allUserAttempts,
      review: reviewItems
    }
  }

  // ---- Quiz Validation Helper ----
  const validateQuizPayload = (body, existingQuiz = null) => {
    const {
      courseId,
      moduleNumber,
      moduleTitle,
      title,
      description,
      instructions,
      difficulty,
      status,
      durationMinutes,
      totalMarks,
      passingPercentage,
      maxAttempts,
      availableFrom,
      dueDate,
      randomizeQuestions,
      layoutMode,
      resultRelease,
      allowReview,
      showCorrectAnswers
    } = body || {}

    const cid = courseId !== undefined ? Number(courseId) : existingQuiz?.course_id
    if (!Number.isInteger(cid) || cid <= 0) return { error: 'Please select a valid course.' }
    const course = one('SELECT id, title FROM courses WHERE id=?', [cid])
    if (!course) return { error: 'Selected course does not exist.' }

    const cleanTitle = String(title !== undefined ? title : existingQuiz?.title || '').trim()
    if (cleanTitle.length < 3) return { error: 'Quiz title must be at least 3 characters.' }
    if (cleanTitle.length > 180) return { error: 'Quiz title must be 180 characters or fewer.' }

    const cleanDiff = QUIZ_DIFFICULTIES.includes(difficulty)
      ? difficulty
      : existingQuiz?.difficulty || 'Intermediate'
    const cleanStatus = ['Draft', 'Published'].includes(status) ? status : existingQuiz?.status || 'Draft'

    let cleanDuration = existingQuiz ? existingQuiz.duration_minutes : null
    if (durationMinutes !== undefined) {
      if (durationMinutes === null || durationMinutes === '' || Number(durationMinutes) === 0) {
        cleanDuration = null
      } else {
        const d = Number(durationMinutes)
        if (!Number.isInteger(d) || d < 1 || d > 360) {
          return { error: 'Duration must be between 1 and 360 minutes (or empty for untimed).' }
        }
        cleanDuration = d
      }
    }

    const cleanPassing =
      passingPercentage !== undefined ? Number(passingPercentage) : Number(existingQuiz?.passing_percentage ?? 60)
    if (!Number.isFinite(cleanPassing) || cleanPassing < 0 || cleanPassing > 100) {
      return { error: 'Passing percentage must be between 0 and 100.' }
    }

    const cleanMaxAttempts =
      maxAttempts !== undefined ? Number(maxAttempts) : Number(existingQuiz?.max_attempts ?? 1)
    if (!Number.isInteger(cleanMaxAttempts) || cleanMaxAttempts < 0 || cleanMaxAttempts > 20) {
      return { error: 'Maximum attempts must be between 0 (unlimited) and 20.' }
    }

    const cleanTotalMarks =
      totalMarks !== undefined && totalMarks !== '' ? round2(totalMarks) : round2(existingQuiz?.total_marks ?? 0)
    if (!Number.isFinite(cleanTotalMarks) || cleanTotalMarks < 0 || cleanTotalMarks > 1000) {
      return { error: 'Total marks must be between 0 and 1000.' }
    }

    let cleanAvail = existingQuiz ? existingQuiz.available_from : null
    if (availableFrom !== undefined) {
      if (!availableFrom || !String(availableFrom).trim()) {
        cleanAvail = null
      } else {
        cleanAvail = normalizeEventDateTime(String(availableFrom))
        if (!cleanAvail) return { error: 'Availability start date/time is invalid.' }
      }
    }

    let cleanDue = existingQuiz ? existingQuiz.due_date : null
    if (dueDate !== undefined) {
      if (!dueDate || !String(dueDate).trim()) {
        cleanDue = null
      } else {
        cleanDue = normalizeEventDateTime(String(dueDate))
        if (!cleanDue) return { error: 'Deadline date/time is invalid.' }
      }
    }

    if (cleanAvail && cleanDue && cleanDue <= cleanAvail) {
      return { error: 'Quiz deadline must be after the availability start date.' }
    }

    const cleanLayout = LAYOUT_MODES.includes(layoutMode) ? layoutMode : existingQuiz?.layout_mode || 'single'
    const cleanRelease = RESULT_RELEASE_MODES.includes(resultRelease)
      ? resultRelease
      : existingQuiz?.result_release || 'immediate'

    let cleanModNum = existingQuiz ? existingQuiz.module_number : null
    let cleanModTitle = existingQuiz ? existingQuiz.module_title || '' : ''
    if (moduleNumber !== undefined) {
      if (moduleNumber === null || moduleNumber === '') {
        cleanModNum = null
        cleanModTitle = ''
      } else {
        cleanModNum = Number(moduleNumber)
        const modRow = one('SELECT module_title FROM lessons WHERE course_id=? AND module_number=? LIMIT 1', [
          cid,
          cleanModNum
        ])
        cleanModTitle = moduleTitle?.trim() || modRow?.module_title || `Module ${cleanModNum}`
      }
    }

    return {
      course,
      data: {
        courseId: cid,
        moduleNumber: cleanModNum,
        moduleTitle: cleanModTitle,
        title: cleanTitle,
        description: String(description !== undefined ? description : existingQuiz?.description || '')
          .trim()
          .slice(0, 2000),
        instructions: String(instructions !== undefined ? instructions : existingQuiz?.instructions || '')
          .trim()
          .slice(0, 4000),
        difficulty: cleanDiff,
        status: cleanStatus,
        durationMinutes: cleanDuration,
        totalMarks: cleanTotalMarks,
        passingPercentage: round2(cleanPassing),
        maxAttempts: cleanMaxAttempts,
        availableFrom: cleanAvail,
        dueDate: cleanDue,
        randomizeQuestions:
          randomizeQuestions !== undefined ? (randomizeQuestions ? 1 : 0) : Number(existingQuiz?.randomize_questions || 0),
        layoutMode: cleanLayout,
        resultRelease: cleanRelease,
        allowReview: allowReview !== undefined ? (allowReview ? 1 : 0) : existingQuiz ? Number(existingQuiz.allow_review) : 1,
        showCorrectAnswers:
          showCorrectAnswers !== undefined
            ? showCorrectAnswers
              ? 1
              : 0
            : existingQuiz
            ? Number(existingQuiz.show_correct_answers)
            : 1
      }
    }
  }

  const validateQuestionPayload = body => {
    const {
      questionType,
      questionText,
      marks,
      difficulty,
      explanation,
      expectedAnswers,
      allowMultipleCorrect,
      options
    } = body || {}

    if (!QUESTION_TYPES.includes(questionType)) {
      return { error: `Question type must be one of: ${QUESTION_TYPES.join(', ')}.` }
    }
    const cleanText = String(questionText || '').trim()
    if (cleanText.length < 3) return { error: 'Question text is required (at least 3 characters).' }
    if (cleanText.length > 2000) return { error: 'Question text must be 2000 characters or fewer.' }

    const cleanMarks = round2(marks)
    if (!Number.isFinite(cleanMarks) || cleanMarks <= 0 || cleanMarks > 100) {
      return { error: 'Question marks must be between 0.5 and 100.' }
    }
    const cleanDiff = QUIZ_DIFFICULTIES.includes(difficulty) ? difficulty : 'Intermediate'
    const cleanExplanation = String(explanation || '').trim().slice(0, 2000)

    if (questionType === 'short_answer') {
      const expArr = Array.isArray(expectedAnswers)
        ? expectedAnswers.map(s => String(s || '').trim()).filter(Boolean)
        : String(expectedAnswers || '')
            .split('\n')
            .map(s => s.trim())
            .filter(Boolean)
      return {
        data: {
          questionType,
          questionText: cleanText,
          marks: cleanMarks,
          difficulty: cleanDiff,
          explanation: cleanExplanation,
          expectedAnswers: expArr,
          allowMultipleCorrect: 0,
          options: []
        }
      }
    }

    if (questionType === 'true_false') {
      const normalizedOpts = Array.isArray(options) && options.length === 2
        ? options.map((o, idx) => ({
            optionText: String(o.optionText || (idx === 0 ? 'True' : 'False')).trim(),
            isCorrect: Boolean(o.isCorrect)
          }))
        : [
            { optionText: 'True', isCorrect: body.correctBoolean !== false },
            { optionText: 'False', isCorrect: body.correctBoolean === false }
          ]
      const correctCount = normalizedOpts.filter(o => o.isCorrect).length
      if (correctCount !== 1) return { error: 'True/False question must have exactly one correct answer.' }
      return {
        data: {
          questionType,
          questionText: cleanText,
          marks: cleanMarks,
          difficulty: cleanDiff,
          explanation: cleanExplanation,
          expectedAnswers: [],
          allowMultipleCorrect: 0,
          options: normalizedOpts
        }
      }
    }

    // mcq or multiple_select
    if (!Array.isArray(options)) return { error: 'Answer options are required.' }
    const cleanOpts = options
      .map(o => ({
        optionText: String(o?.optionText || '').trim(),
        isCorrect: Boolean(o?.isCorrect)
      }))
      .filter(o => o.optionText.length > 0)

    if (cleanOpts.length < 2) return { error: 'Provide at least 2 non-empty answer options.' }
    const correctCount = cleanOpts.filter(o => o.isCorrect).length
    if (correctCount === 0) return { error: 'Mark at least one option as correct.' }

    const multiFlag = questionType === 'multiple_select' ? 1 : allowMultipleCorrect ? 1 : 0
    if (questionType === 'mcq' && !multiFlag && correctCount > 1) {
      return { error: 'Single-choice MCQ can only have one correct option (enable Multiple Correct or use Multiple Select).' }
    }
    if (questionType === 'multiple_select' && correctCount < 1) {
      return { error: 'Multiple Select requires at least one correct option.' }
    }

    return {
      data: {
        questionType,
        questionText: cleanText,
        marks: cleanMarks,
        difficulty: cleanDiff,
        explanation: cleanExplanation,
        expectedAnswers: [],
        allowMultipleCorrect: multiFlag,
        options: cleanOpts
      }
    }
  }

  const syncQuizTotalMarks = quizId => {
    const sum = round2(one('SELECT COALESCE(SUM(marks), 0) AS s FROM quiz_questions WHERE quiz_id=?', [quizId])?.s || 0)
    run('UPDATE quizzes SET total_marks=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [sum, quizId])
  }

  // ========================================================================
  // 1. NOTIFICATIONS ROUTES
  // ========================================================================

  app.get('/api/notifications', auth, (req, res) => {
    ensureUpcomingDeadlineNotifications(req.user)
    const items = all(
      `SELECT id, type, title, message, link, course_title AS courseTitle, is_read AS isRead, created_at AS createdAt
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 30`,
      [req.user.id]
    ).map(n => ({ ...n, isRead: Number(n.isRead) === 1 }))
    const unreadCount = one('SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND is_read=0', [req.user.id])?.c || 0
    res.json({ notifications: items, unreadCount })
  })

  app.put('/api/notifications/read-all', auth, (req, res) => {
    run('UPDATE notifications SET is_read=1 WHERE user_id=? AND is_read=0', [req.user.id])
    save()
    res.json({ success: true })
  })

  app.put('/api/notifications/:id/read', auth, (req, res) => {
    const nid = Number(req.params.id)
    const row = one('SELECT id FROM notifications WHERE id=? AND user_id=?', [nid, req.user.id])
    if (!row) return res.status(404).json({ error: 'Notification not found' })
    run('UPDATE notifications SET is_read=1 WHERE id=?', [nid])
    save()
    res.json({ success: true })
  })

  // ========================================================================
  // 2. STUDENT & SHARED QUIZ ROUTES
  // ========================================================================

  app.get('/api/quizzes', auth, (req, res) => {
    ensureUpcomingDeadlineNotifications(req.user)
    const { courseId, difficulty, status, q } = req.query || {}
    const conditions = []
    const params = []

    if (req.user.role === 'admin') {
      conditions.push('1=1')
    } else {
      conditions.push("q.status = 'Published'")
      conditions.push('q.course_id IN (SELECT course_id FROM enrollments WHERE user_id = ?)')
      params.push(req.user.id)
    }

    if (courseId && courseId !== 'all') {
      const cid = Number(courseId)
      if (Number.isInteger(cid) && cid > 0) {
        conditions.push('q.course_id = ?')
        params.push(cid)
      }
    }
    if (difficulty && QUIZ_DIFFICULTIES.includes(String(difficulty))) {
      conditions.push('q.difficulty = ?')
      params.push(String(difficulty))
    }
    if (q && String(q).trim()) {
      const term = `%${String(q).trim().toLowerCase()}%`
      conditions.push('(lower(q.title) LIKE ? OR lower(q.description) LIKE ? OR lower(c.title) LIKE ?)')
      params.push(term, term, term)
    }

    const rows = all(
      `SELECT q.*, c.title AS courseTitle, c.category AS courseCategory,
        (SELECT COUNT(*) FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS questionCount,
        (SELECT COALESCE(SUM(qq.marks), 0) FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS questionMarksSum
       FROM quizzes q
       JOIN courses c ON c.id = q.course_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY CASE WHEN q.due_date IS NULL THEN 1 ELSE 0 END, q.due_date ASC, q.created_at DESC`,
      params
    )

    let formatted = rows.map(r => formatQuizSummary(r, req.user))
    if (status && status !== 'all') {
      formatted = formatted.filter(item => item.studentStatus === status || item.availability === status)
    }
    res.json(formatted)
  })

  app.get('/api/quizzes/:id', auth, (req, res) => {
    const qid = Number(req.params.id)
    const quizRow = getQuizRow(qid)
    if (!quizRow) return res.status(404).json({ error: 'Quiz not found' })

    if (req.user.role !== 'admin') {
      if (quizRow.status !== 'Published') {
        return res.status(404).json({ error: 'Quiz is not currently published' })
      }
      const enrolled = one('SELECT id FROM enrollments WHERE user_id=? AND course_id=?', [req.user.id, quizRow.course_id])
      if (!enrolled) {
        return res.status(403).json({ error: 'Enroll in this course to access its quizzes' })
      }
    }

    const summary = formatQuizSummary(quizRow, req.user)
    const attempts = all(
      `SELECT * FROM quiz_attempts WHERE quiz_id=? AND user_id=? ORDER BY attempt_number DESC`,
      [quizRow.id, req.user.id]
    ).map(a => {
      const checked = checkAndAutoExpireAttempt(a)
      const released = req.user.role === 'admin' || isResultReleasedForStudent(quizRow, checked)
      return {
        id: checked.id,
        attemptNumber: checked.attempt_number,
        status: checked.status,
        startedAt: checked.started_at,
        submittedAt: checked.submitted_at,
        durationSeconds: Number(checked.duration_seconds || 0),
        requiresReview: Number(checked.requires_review) === 1,
        resultsAvailable: released,
        obtainedMarks: released ? round2(checked.obtained_marks) : null,
        totalMarks: round2(checked.total_marks || summary.totalMarks),
        percentage: released ? round2(checked.percentage) : null,
        passed: released ? (checked.passed === 1 ? true : checked.passed === 0 ? false : null) : null
      }
    })

    res.json({ ...summary, attempts })
  })

  app.post('/api/quizzes/:id/start', auth, (req, res) => {
    const qid = Number(req.params.id)
    const quizRow = getQuizRow(qid)
    if (!quizRow) return res.status(404).json({ error: 'Quiz not found' })

    if (req.user.role !== 'admin') {
      if (quizRow.status !== 'Published') {
        return res.status(403).json({ error: 'This quiz is not published' })
      }
      const enrolled = one('SELECT id FROM enrollments WHERE user_id=? AND course_id=?', [req.user.id, quizRow.course_id])
      if (!enrolled) {
        return res.status(403).json({ error: 'You must be enrolled in this course to take this quiz' })
      }
    }

    const questions = getQuizQuestionsWithOptions(quizRow.id, false)
    if (questions.length === 0) {
      return res.status(400).json({ error: 'This quiz does not have any questions yet' })
    }

    // Check for existing in-progress attempt first (safe browser refresh / resume)
    let active = one(
      `SELECT * FROM quiz_attempts WHERE quiz_id=? AND user_id=? AND status='in_progress' ORDER BY id DESC LIMIT 1`,
      [quizRow.id, req.user.id]
    )
    if (active) {
      active = checkAndAutoExpireAttempt(active)
      if (active.status !== 'in_progress') {
        return res.json({
          resumed: false,
          autoSubmitted: true,
          attemptId: active.id,
          result: buildAttemptResultPayload(active, quizRow, req.user)
        })
      }
    } else {
      // Enforce availability window & deadline
      const availability = computeAvailabilityState(quizRow)
      if (req.user.role !== 'admin') {
        if (availability === 'upcoming') {
          return res.status(403).json({ error: `This quiz opens on ${quizRow.available_from.replace('T', ' ')}` })
        }
        if (availability === 'closed') {
          return res.status(403).json({ error: 'The deadline for this quiz has passed' })
        }
      }

      // Enforce max attempts
      const completedCount =
        one(`SELECT COUNT(*) AS c FROM quiz_attempts WHERE quiz_id=? AND user_id=? AND status != 'in_progress'`, [
          quizRow.id,
          req.user.id
        ])?.c || 0
      const maxAttempts = Number(quizRow.max_attempts ?? 1)
      if (maxAttempts > 0 && completedCount >= maxAttempts) {
        return res.status(403).json({ error: `Maximum attempt limit (${maxAttempts}) reached for this quiz` })
      }

      const questionIds = questions.map(q => q.id)
      const orderedIds = Number(quizRow.randomize_questions) === 1 ? shuffleArray(questionIds) : questionIds
      const startedAt = new Date().toISOString()

      let expiresMs = null
      if (quizRow.duration_minutes && Number(quizRow.duration_minutes) > 0) {
        expiresMs = Date.now() + Number(quizRow.duration_minutes) * 60 * 1000
      }
      if (quizRow.due_date && req.user.role !== 'admin') {
        const dueMs = parseLocalDateTimeMs(quizRow.due_date)
        if (dueMs) {
          expiresMs = expiresMs ? Math.min(expiresMs, dueMs) : dueMs
        }
      }
      const expiresAt = expiresMs ? new Date(expiresMs).toISOString() : null
      const totalMarks = effectiveTotalMarks(quizRow)

      run(
        `INSERT INTO quiz_attempts(quiz_id, user_id, attempt_number, status, question_order, started_at, expires_at, total_marks)
         VALUES(?, ?, ?, 'in_progress', ?, ?, ?, ?)`,
        [quizRow.id, req.user.id, completedCount + 1, JSON.stringify(orderedIds), startedAt, expiresAt, totalMarks]
      )
      const newAttemptId = id()
      save()
      active = one('SELECT * FROM quiz_attempts WHERE id=?', [newAttemptId])
    }

    const order = parseJsonSafe(active.question_order, [])
    const orderedQuestions = order.length
      ? order.map(qidItem => questions.find(q => q.id === Number(qidItem))).filter(Boolean)
      : questions
    const savedRows = all('SELECT question_id, selected_option_ids, answer_text FROM quiz_responses WHERE attempt_id=?', [
      active.id
    ])
    const savedResponses = {}
    for (const r of savedRows) {
      savedResponses[r.question_id] = {
        selectedOptionIds: parseJsonSafe(r.selected_option_ids, []).map(Number),
        answerText: r.answer_text || ''
      }
    }

    const remainingSeconds = active.expires_at
      ? Math.max(0, Math.floor((new Date(active.expires_at).getTime() - Date.now()) / 1000))
      : null

    res.status(200).json({
      attemptId: active.id,
      attemptNumber: active.attempt_number,
      status: active.status,
      startedAt: active.started_at,
      expiresAt: active.expires_at,
      remainingSeconds,
      quiz: formatQuizSummary(quizRow, req.user),
      questions: orderedQuestions,
      savedResponses
    })
  })

  app.get('/api/quiz-attempts/:attemptId', auth, (req, res) => {
    const aid = Number(req.params.attemptId)
    let attempt = one('SELECT * FROM quiz_attempts WHERE id=?', [aid])
    if (!attempt) return res.status(404).json({ error: 'Quiz attempt not found' })
    if (req.user.role !== 'admin' && Number(attempt.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You are not authorized to view this quiz attempt' })
    }

    attempt = checkAndAutoExpireAttempt(attempt)
    const quizRow = getQuizRow(attempt.quiz_id)
    if (!quizRow) return res.status(404).json({ error: 'Associated quiz not found' })

    if (attempt.status === 'in_progress') {
      const questions = getQuizQuestionsWithOptions(quizRow.id, false)
      const order = parseJsonSafe(attempt.question_order, [])
      const orderedQuestions = order.length
        ? order.map(qidItem => questions.find(q => q.id === Number(qidItem))).filter(Boolean)
        : questions
      const savedRows = all('SELECT question_id, selected_option_ids, answer_text FROM quiz_responses WHERE attempt_id=?', [
        attempt.id
      ])
      const savedResponses = {}
      for (const r of savedRows) {
        savedResponses[r.question_id] = {
          selectedOptionIds: parseJsonSafe(r.selected_option_ids, []).map(Number),
          answerText: r.answer_text || ''
        }
      }
      const remainingSeconds = attempt.expires_at
        ? Math.max(0, Math.floor((new Date(attempt.expires_at).getTime() - Date.now()) / 1000))
        : null
      return res.json({
        attemptId: attempt.id,
        attemptNumber: attempt.attempt_number,
        status: attempt.status,
        startedAt: attempt.started_at,
        expiresAt: attempt.expires_at,
        remainingSeconds,
        quiz: formatQuizSummary(quizRow, req.user),
        questions: orderedQuestions,
        savedResponses
      })
    }

    return res.json(buildAttemptResultPayload(attempt, quizRow, req.user))
  })

  app.put('/api/quiz-attempts/:attemptId/responses', auth, (req, res) => {
    const aid = Number(req.params.attemptId)
    let attempt = one('SELECT * FROM quiz_attempts WHERE id=?', [aid])
    if (!attempt) return res.status(404).json({ error: 'Quiz attempt not found' })
    if (Number(attempt.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You cannot modify another student\'s attempt' })
    }

    attempt = checkAndAutoExpireAttempt(attempt)
    if (attempt.status !== 'in_progress') {
      return res.status(409).json({
        error: 'This quiz attempt has already been submitted',
        autoSubmitted: true,
        attemptId: attempt.id
      })
    }

    const { questionId, selectedOptionIds, answerText } = req.body || {}
    const q = one('SELECT id, question_type, marks FROM quiz_questions WHERE id=? AND quiz_id=?', [
      Number(questionId),
      attempt.quiz_id
    ])
    if (!q) return res.status(400).json({ error: 'Invalid question for this quiz attempt' })

    const validOptIds = all('SELECT id FROM quiz_options WHERE question_id=?', [q.id]).map(o => o.id)
    const cleanSelected = Array.isArray(selectedOptionIds)
      ? Array.from(new Set(selectedOptionIds.map(Number).filter(n => validOptIds.includes(n))))
      : []
    const cleanText = typeof answerText === 'string' ? answerText.slice(0, 4000) : ''

    run(
      `INSERT INTO quiz_responses(attempt_id, question_id, selected_option_ids, answer_text, max_marks, updated_at)
       VALUES(?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(attempt_id, question_id) DO UPDATE SET
         selected_option_ids=excluded.selected_option_ids,
         answer_text=excluded.answer_text,
         updated_at=CURRENT_TIMESTAMP`,
      [attempt.id, q.id, JSON.stringify(cleanSelected), cleanText, Number(q.marks) || 1]
    )
    save()

    res.json({ success: true, questionId: q.id, savedAt: new Date().toISOString() })
  })

  app.post('/api/quiz-attempts/:attemptId/submit', auth, (req, res) => {
    const aid = Number(req.params.attemptId)
    const attempt = one('SELECT * FROM quiz_attempts WHERE id=?', [aid])
    if (!attempt) return res.status(404).json({ error: 'Quiz attempt not found' })
    if (Number(attempt.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You cannot submit another student\'s attempt' })
    }

    const quizRow = getQuizRow(attempt.quiz_id)
    if (!quizRow) return res.status(404).json({ error: 'Associated quiz not found' })

    if (attempt.status !== 'in_progress') {
      return res.json(buildAttemptResultPayload(attempt, quizRow, req.user))
    }

    const autoExpired = Boolean(req.body?.autoExpired) || Boolean(attempt.expires_at && Date.now() >= new Date(attempt.expires_at).getTime())
    const finalized = evaluateAndFinalizeAttempt(attempt.id, req.body?.responses || null, autoExpired)
    res.json(buildAttemptResultPayload(finalized, quizRow, req.user))
  })

  // ========================================================================
  // 3. ADMIN QUIZ, QUESTION & ASSESSMENT MANAGEMENT ROUTES
  // ========================================================================

  app.get('/api/admin/assessments/overview', auth, admin, (req, res) => {
    const totalQuizzes = one('SELECT COUNT(*) AS c FROM quizzes')?.c || 0
    const publishedQuizzes = one("SELECT COUNT(*) AS c FROM quizzes WHERE status='Published'")?.c || 0
    const draftQuizzes = one("SELECT COUNT(*) AS c FROM quizzes WHERE status='Draft'")?.c || 0
    const totalAttempts = one("SELECT COUNT(*) AS c FROM quiz_attempts WHERE status != 'in_progress'")?.c || 0
    const pendingReviewCount = one("SELECT COUNT(*) AS c FROM quiz_attempts WHERE requires_review=1 AND status='pending_review'")?.c || 0
    const studentsRequiringReview =
      one("SELECT COUNT(DISTINCT user_id) AS c FROM quiz_attempts WHERE requires_review=1 AND status='pending_review'")?.c || 0

    const gradedStats = one(
      `SELECT COUNT(*) AS gradedCount,
        COALESCE(AVG(percentage), 0) AS avgScore,
        SUM(CASE WHEN passed=1 THEN 1 ELSE 0 END) AS passCount
       FROM quiz_attempts
       WHERE status='graded'`
    )
    const gradedCount = Number(gradedStats?.gradedCount || 0)
    const averageScore = gradedCount > 0 ? round2(gradedStats.avgScore) : 0
    const passRate = gradedCount > 0 ? round2((Number(gradedStats.passCount || 0) / gradedCount) * 100) : 0

    const recentAttempts = all(
      `SELECT a.id, a.quiz_id AS quizId, a.attempt_number AS attemptNumber, a.status,
        a.obtained_marks AS obtainedMarks, a.total_marks AS totalMarks, a.percentage, a.passed,
        a.requires_review AS requiresReview, a.submitted_at AS submittedAt, a.duration_seconds AS durationSeconds,
        q.title AS quizTitle, c.title AS courseTitle, u.name AS studentName, u.email AS studentEmail
       FROM quiz_attempts a
       JOIN quizzes q ON q.id = a.quiz_id
       JOIN courses c ON c.id = q.course_id
       JOIN users u ON u.id = a.user_id
       WHERE a.status != 'in_progress'
       ORDER BY a.submitted_at DESC, a.id DESC
       LIMIT 15`
    ).map(r => ({
      ...r,
      obtainedMarks: round2(r.obtainedMarks),
      totalMarks: round2(r.totalMarks),
      percentage: round2(r.percentage),
      passed: r.passed === 1 ? true : r.passed === 0 ? false : null,
      requiresReview: Number(r.requiresReview) === 1
    }))

    res.json({
      stats: {
        totalQuizzes,
        publishedQuizzes,
        draftQuizzes,
        totalAttempts,
        gradedAttempts: gradedCount,
        averageScore,
        passRate,
        pendingReviewCount,
        studentsRequiringReview
      },
      recentAttempts
    })
  })

  app.get('/api/admin/quizzes', auth, admin, (req, res) => {
    const rows = all(
      `SELECT q.*, c.title AS courseTitle, c.category AS courseCategory,
        (SELECT COUNT(*) FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS questionCount,
        (SELECT COALESCE(SUM(qq.marks), 0) FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS questionMarksSum,
        (SELECT COUNT(*) FROM quiz_attempts a WHERE a.quiz_id = q.id AND a.status != 'in_progress') AS attemptCount,
        (SELECT COUNT(*) FROM quiz_attempts a WHERE a.quiz_id = q.id AND a.status = 'pending_review') AS pendingReviewCount,
        (SELECT COALESCE(AVG(a.percentage), 0) FROM quiz_attempts a WHERE a.quiz_id = q.id AND a.status = 'graded') AS avgScore
       FROM quizzes q
       JOIN courses c ON c.id = q.course_id
       ORDER BY q.updated_at DESC, q.id DESC`
    )
    res.json(
      rows.map(r => ({
        ...formatQuizSummary(r, req.user),
        attemptCount: Number(r.attemptCount || 0),
        pendingReviewCount: Number(r.pendingReviewCount || 0),
        avgScore: round2(r.avgScore || 0)
      }))
    )
  })

  app.post('/api/admin/quizzes', auth, admin, (req, res) => {
    const validated = validateQuizPayload(req.body)
    if (validated.error) return res.status(400).json({ error: validated.error })
    const d = validated.data

    // Prevent publishing an empty quiz with 0 questions on initial creation
    const initialStatus = d.status === 'Published' ? 'Draft' : d.status

    run(
      `INSERT INTO quizzes(
        course_id, module_number, module_title, title, description, instructions,
        difficulty, status, duration_minutes, total_marks, passing_percentage,
        max_attempts, available_from, due_date, randomize_questions, layout_mode,
        result_release, allow_review, show_correct_answers, created_by, created_at, updated_at
       ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`,
      [
        d.courseId,
        d.moduleNumber,
        d.moduleTitle,
        d.title,
        d.description,
        d.instructions,
        d.difficulty,
        initialStatus,
        d.durationMinutes,
        d.totalMarks,
        d.passingPercentage,
        d.maxAttempts,
        d.availableFrom,
        d.dueDate,
        d.randomizeQuestions,
        d.layoutMode,
        d.resultRelease,
        d.allowReview,
        d.showCorrectAnswers,
        req.user.id
      ]
    )
    const newId = id()
    const createdRow = getQuizRow(newId)
    syncQuizCalendarEvent(createdRow, req.user.id)
    save()

    res.status(201).json({
      ...formatQuizSummary(createdRow, req.user),
      questions: [],
      note: d.status === 'Published' ? 'Created as Draft until at least one question is added.' : undefined
    })
  })

  app.get('/api/admin/quizzes/:id', auth, admin, (req, res) => {
    const qid = Number(req.params.id)
    const quizRow = getQuizRow(qid)
    if (!quizRow) return res.status(404).json({ error: 'Quiz not found' })
    const questions = getQuizQuestionsWithOptions(qid, true)
    const courseModules = all(
      `SELECT DISTINCT module_number AS number, module_title AS title
       FROM lessons WHERE course_id=? ORDER BY module_number ASC`,
      [quizRow.course_id]
    )
    res.json({
      ...formatQuizSummary(quizRow, req.user),
      questions,
      courseModules
    })
  })

  app.put('/api/admin/quizzes/:id', auth, admin, (req, res) => {
    const qid = Number(req.params.id)
    const existing = getQuizRow(qid)
    if (!existing) return res.status(404).json({ error: 'Quiz not found' })

    const validated = validateQuizPayload(req.body, existing)
    if (validated.error) return res.status(400).json({ error: validated.error })
    const d = validated.data

    if (d.status === 'Published' && Number(existing.questionCount || 0) === 0) {
      return res.status(400).json({ error: 'Add at least one question before publishing this quiz.' })
    }

    run(
      `UPDATE quizzes
       SET course_id=?, module_number=?, module_title=?, title=?, description=?, instructions=?,
           difficulty=?, status=?, duration_minutes=?, total_marks=?, passing_percentage=?,
           max_attempts=?, available_from=?, due_date=?, randomize_questions=?, layout_mode=?,
           result_release=?, allow_review=?, show_correct_answers=?, updated_at=CURRENT_TIMESTAMP
       WHERE id=?`,
      [
        d.courseId,
        d.moduleNumber,
        d.moduleTitle,
        d.title,
        d.description,
        d.instructions,
        d.difficulty,
        d.status,
        d.durationMinutes,
        d.totalMarks,
        d.passingPercentage,
        d.maxAttempts,
        d.availableFrom,
        d.dueDate,
        d.randomizeQuestions,
        d.layoutMode,
        d.resultRelease,
        d.allowReview,
        d.showCorrectAnswers,
        qid
      ]
    )

    const updated = getQuizRow(qid)
    syncQuizCalendarEvent(updated, req.user.id)

    // Trigger deduplicated notifications on publish or deadline change
    if (existing.status !== 'Published' && updated.status === 'Published') {
      notifyEnrolledStudents(updated.course_id, studentId => ({
        type: 'quiz_published',
        title: `New quiz published: ${updated.title}`,
        message: updated.due_date
          ? `Available now. Deadline: ${updated.due_date.replace('T', ' ')}.`
          : 'Available now in Quizzes & Assessments.',
        link: `/quizzes/${updated.id}/take`,
        courseTitle: updated.courseTitle || '',
        dedupeKey: `quiz_published_${updated.id}_${studentId}`
      }))
    } else if (updated.status === 'Published' && existing.due_date !== updated.due_date && updated.due_date) {
      notifyEnrolledStudents(updated.course_id, studentId => ({
        type: 'quiz_deadline_changed',
        title: `Deadline updated: ${updated.title}`,
        message: `New deadline: ${updated.due_date.replace('T', ' ')}.`,
        link: `/quizzes/${updated.id}/take`,
        courseTitle: updated.courseTitle || '',
        dedupeKey: `quiz_deadline_changed_${updated.id}_${updated.due_date}_${studentId}`
      }))
    }

    save()
    res.json({
      ...formatQuizSummary(updated, req.user),
      questions: getQuizQuestionsWithOptions(qid, true)
    })
  })

  app.patch('/api/admin/quizzes/:id/status', auth, admin, (req, res) => {
    const qid = Number(req.params.id)
    const existing = getQuizRow(qid)
    if (!existing) return res.status(404).json({ error: 'Quiz not found' })
    const nextStatus = req.body?.status === 'Published' ? 'Published' : 'Draft'

    if (nextStatus === 'Published' && Number(existing.questionCount || 0) === 0) {
      return res.status(400).json({ error: 'Add at least one question before publishing this quiz.' })
    }

    run('UPDATE quizzes SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [nextStatus, qid])
    const updated = getQuizRow(qid)
    syncQuizCalendarEvent(updated, req.user.id)

    if (existing.status !== 'Published' && nextStatus === 'Published') {
      notifyEnrolledStudents(updated.course_id, studentId => ({
        type: 'quiz_published',
        title: `New quiz published: ${updated.title}`,
        message: updated.due_date
          ? `Available now. Deadline: ${updated.due_date.replace('T', ' ')}.`
          : 'Available now in Quizzes & Assessments.',
        link: `/quizzes/${updated.id}/take`,
        courseTitle: updated.courseTitle || '',
        dedupeKey: `quiz_published_${updated.id}_${studentId}`
      }))
    }

    save()
    res.json(formatQuizSummary(updated, req.user))
  })

  app.delete('/api/admin/quizzes/:id', auth, admin, (req, res) => {
    const qid = Number(req.params.id)
    const existing = one('SELECT id FROM quizzes WHERE id=?', [qid])
    if (!existing) return res.status(404).json({ error: 'Quiz not found' })

    run('DELETE FROM calendar_events WHERE quiz_id=?', [qid])
    run('DELETE FROM quiz_responses WHERE attempt_id IN (SELECT id FROM quiz_attempts WHERE quiz_id=?)', [qid])
    run('DELETE FROM quiz_attempts WHERE quiz_id=?', [qid])
    run('DELETE FROM quiz_options WHERE question_id IN (SELECT id FROM quiz_questions WHERE quiz_id=?)', [qid])
    run('DELETE FROM quiz_questions WHERE quiz_id=?', [qid])
    run('DELETE FROM quizzes WHERE id=?', [qid])
    save()
    res.json({ success: true, id: qid })
  })

  // ---- Question Management Routes ----

  app.post('/api/admin/quizzes/:id/questions', auth, admin, (req, res) => {
    const qid = Number(req.params.id)
    if (!one('SELECT id FROM quizzes WHERE id=?', [qid])) return res.status(404).json({ error: 'Quiz not found' })
    const validated = validateQuestionPayload(req.body)
    if (validated.error) return res.status(400).json({ error: validated.error })
    const d = validated.data

    const maxPos = one('SELECT COALESCE(MAX(position), 0) AS m FROM quiz_questions WHERE quiz_id=?', [qid])?.m || 0
    run(
      `INSERT INTO quiz_questions(quiz_id, question_type, question_text, marks, difficulty, explanation, expected_answers, allow_multiple_correct, position, created_at, updated_at)
       VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [
        qid,
        d.questionType,
        d.questionText,
        d.marks,
        d.difficulty,
        d.explanation,
        JSON.stringify(d.expectedAnswers),
        d.allowMultipleCorrect,
        maxPos + 1
      ]
    )
    const newQid = id()
    d.options.forEach((opt, idx) => {
      run('INSERT INTO quiz_options(question_id, option_text, is_correct, position) VALUES(?, ?, ?, ?)', [
        newQid,
        opt.optionText,
        opt.isCorrect ? 1 : 0,
        idx + 1
      ])
    })

    syncQuizTotalMarks(qid)
    save()
    const questions = getQuizQuestionsWithOptions(qid, true)
    res.status(201).json({
      question: questions.find(x => x.id === newQid),
      totalMarks: effectiveTotalMarks(getQuizRow(qid))
    })
  })

  app.put('/api/admin/quizzes/:id/questions/:questionId', auth, admin, (req, res) => {
    const qid = Number(req.params.id)
    const questionId = Number(req.params.questionId)
    const existing = one('SELECT * FROM quiz_questions WHERE id=? AND quiz_id=?', [questionId, qid])
    if (!existing) return res.status(404).json({ error: 'Question not found' })

    const validated = validateQuestionPayload(req.body)
    if (validated.error) return res.status(400).json({ error: validated.error })
    const d = validated.data

    run(
      `UPDATE quiz_questions
       SET question_type=?, question_text=?, marks=?, difficulty=?, explanation=?, expected_answers=?, allow_multiple_correct=?, updated_at=CURRENT_TIMESTAMP
       WHERE id=?`,
      [
        d.questionType,
        d.questionText,
        d.marks,
        d.difficulty,
        d.explanation,
        JSON.stringify(d.expectedAnswers),
        d.allowMultipleCorrect,
        questionId
      ]
    )
    run('DELETE FROM quiz_options WHERE question_id=?', [questionId])
    d.options.forEach((opt, idx) => {
      run('INSERT INTO quiz_options(question_id, option_text, is_correct, position) VALUES(?, ?, ?, ?)', [
        questionId,
        opt.optionText,
        opt.isCorrect ? 1 : 0,
        idx + 1
      ])
    })

    syncQuizTotalMarks(qid)
    save()
    const questions = getQuizQuestionsWithOptions(qid, true)
    res.json({
      question: questions.find(x => x.id === questionId),
      totalMarks: effectiveTotalMarks(getQuizRow(qid))
    })
  })

  app.delete('/api/admin/quizzes/:id/questions/:questionId', auth, admin, (req, res) => {
    const qid = Number(req.params.id)
    const questionId = Number(req.params.questionId)
    const existing = one('SELECT id FROM quiz_questions WHERE id=? AND quiz_id=?', [questionId, qid])
    if (!existing) return res.status(404).json({ error: 'Question not found' })

    run('DELETE FROM quiz_responses WHERE question_id=?', [questionId])
    run('DELETE FROM quiz_options WHERE question_id=?', [questionId])
    run('DELETE FROM quiz_questions WHERE id=?', [questionId])
    syncQuizTotalMarks(qid)
    save()
    res.json({ success: true, totalMarks: effectiveTotalMarks(getQuizRow(qid)) })
  })

  // ---- Admin Attempts & Manual Grading Routes ----

  app.get('/api/admin/attempts', auth, admin, (req, res) => {
    const { quizId, status, needsReview, q } = req.query || {}
    const conditions = ["a.status != 'in_progress'"]
    const params = []

    if (quizId && quizId !== 'all') {
      const qid = Number(quizId)
      if (Number.isInteger(qid) && qid > 0) {
        conditions.push('a.quiz_id = ?')
        params.push(qid)
      }
    }
    if (status && ['pending_review', 'graded', 'submitted'].includes(String(status))) {
      conditions.push('a.status = ?')
      params.push(String(status))
    }
    if (needsReview === 'true' || needsReview === '1') {
      conditions.push('a.requires_review = 1')
    }
    if (q && String(q).trim()) {
      const term = `%${String(q).trim().toLowerCase()}%`
      conditions.push('(lower(u.name) LIKE ? OR lower(u.email) LIKE ? OR lower(q.title) LIKE ? OR lower(c.title) LIKE ?)')
      params.push(term, term, term, term)
    }

    const rows = all(
      `SELECT a.id, a.quiz_id AS quizId, a.user_id AS userId, a.attempt_number AS attemptNumber,
        a.status, a.obtained_marks AS obtainedMarks, a.total_marks AS totalMarks, a.percentage,
        a.passed, a.requires_review AS requiresReview, a.results_released AS resultsReleased,
        a.submitted_at AS submittedAt, a.duration_seconds AS durationSeconds,
        q.title AS quizTitle, c.title AS courseTitle, u.name AS studentName, u.email AS studentEmail
       FROM quiz_attempts a
       JOIN quizzes q ON q.id = a.quiz_id
       JOIN courses c ON c.id = q.course_id
       JOIN users u ON u.id = a.user_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.requires_review DESC, a.submitted_at DESC, a.id DESC`,
      params
    )

    res.json(
      rows.map(r => ({
        ...r,
        obtainedMarks: round2(r.obtainedMarks),
        totalMarks: round2(r.totalMarks),
        percentage: round2(r.percentage),
        passed: r.passed === 1 ? true : r.passed === 0 ? false : null,
        requiresReview: Number(r.requiresReview) === 1,
        resultsReleased: Number(r.resultsReleased) === 1
      }))
    )
  })

  app.get('/api/admin/attempts/:attemptId', auth, admin, (req, res) => {
    const aid = Number(req.params.attemptId)
    const attempt = one('SELECT * FROM quiz_attempts WHERE id=?', [aid])
    if (!attempt) return res.status(404).json({ error: 'Quiz attempt not found' })
    const quizRow = getQuizRow(attempt.quiz_id)
    if (!quizRow) return res.status(404).json({ error: 'Quiz not found' })
    res.json(buildAttemptResultPayload(attempt, quizRow, req.user))
  })

  app.put('/api/admin/attempts/:attemptId/grade', auth, admin, (req, res) => {
    const aid = Number(req.params.attemptId)
    const attempt = one('SELECT * FROM quiz_attempts WHERE id=?', [aid])
    if (!attempt) return res.status(404).json({ error: 'Quiz attempt not found' })
    if (attempt.status === 'in_progress') {
      return res.status(400).json({ error: 'Cannot grade an attempt that is still in progress' })
    }
    const quizRow = getQuizRow(attempt.quiz_id)
    if (!quizRow) return res.status(404).json({ error: 'Quiz not found' })

    const { grades, overallFeedback, releaseResults } = req.body || {}
    if (Array.isArray(grades)) {
      for (const g of grades) {
        const qid = Number(g.questionId)
        const resp = one('SELECT * FROM quiz_responses WHERE attempt_id=? AND question_id=?', [aid, qid])
        if (!resp) continue
        const maxMarks = Number(resp.max_marks) || 1
        const awarded = round2(g.marksAwarded)
        if (!Number.isFinite(awarded) || awarded < 0 || awarded > maxMarks) {
          return res.status(400).json({ error: `Marks for question #${qid} must be between 0 and ${maxMarks}.` })
        }
        const feedback = String(g.graderFeedback || '').trim().slice(0, 2000)
        const isCorrect = awarded >= maxMarks ? 1 : 0
        run(
          `UPDATE quiz_responses
           SET marks_awarded=?, is_correct=?, needs_review=0, grader_feedback=?, updated_at=CURRENT_TIMESTAMP
           WHERE id=?`,
          [awarded, isCorrect, feedback, resp.id]
        )
      }
    }

    // Recompute totals securely from quiz_responses
    const allResps = all(
      `SELECT r.*, qq.question_type
       FROM quiz_responses r
       JOIN quiz_questions qq ON qq.id = r.question_id
       WHERE r.attempt_id = ?`,
      [aid]
    )

    let autoMarks = 0
    let manualMarks = 0
    let totalMarks = 0
    let stillPending = false

    for (const r of allResps) {
      totalMarks += Number(r.max_marks) || 0
      if (Number(r.needs_review) === 1 || r.marks_awarded === null || r.marks_awarded === undefined) {
        stillPending = true
      } else if (r.question_type === 'short_answer') {
        manualMarks += Number(r.marks_awarded) || 0
      } else {
        autoMarks += Number(r.marks_awarded) || 0
      }
    }

    autoMarks = round2(autoMarks)
    manualMarks = round2(manualMarks)
    totalMarks = round2(totalMarks || attempt.total_marks)
    const obtainedMarks = round2(autoMarks + manualMarks)
    const percentage = totalMarks > 0 ? round2((obtainedMarks / totalMarks) * 100) : 0
    const passed = stillPending ? null : percentage >= Number(quizRow.passing_percentage ?? 60) ? 1 : 0
    const nextStatus = stillPending ? 'pending_review' : 'graded'
    const shouldRelease = releaseResults !== undefined ? (releaseResults ? 1 : 0) : stillPending ? Number(attempt.results_released) : 1
    const cleanOverall =
      overallFeedback !== undefined ? String(overallFeedback || '').trim().slice(0, 2000) : attempt.overall_feedback || ''

    run(
      `UPDATE quiz_attempts
       SET status=?, auto_marks=?, manual_marks=?, obtained_marks=?, total_marks=?, percentage=?,
           passed=?, requires_review=?, results_released=?, overall_feedback=?, graded_by=?, graded_at=CURRENT_TIMESTAMP
       WHERE id=?`,
      [
        nextStatus,
        autoMarks,
        manualMarks,
        obtainedMarks,
        totalMarks,
        percentage,
        passed,
        stillPending ? 1 : 0,
        shouldRelease,
        cleanOverall,
        req.user.id,
        aid
      ]
    )

    if (!stillPending && shouldRelease === 1) {
      createNotification({
        userId: attempt.user_id,
        type: 'grading_feedback',
        title: `Graded: ${quizRow.title}`,
        message: `Your attempt was graded: ${obtainedMarks}/${totalMarks} (${percentage}%) — ${passed ? 'Passed' : 'Not Passed'}.`,
        link: `/quiz-attempts/${aid}/results`,
        courseTitle: quizRow.courseTitle || '',
        dedupeKey: `graded_${aid}_${obtainedMarks}_${cleanOverall.length}`
      })
    }

    save()
    const refreshed = one('SELECT * FROM quiz_attempts WHERE id=?', [aid])
    res.json(buildAttemptResultPayload(refreshed, quizRow, req.user))
  })

  app.post('/api/admin/quizzes/:id/release-results', auth, admin, (req, res) => {
    const qid = Number(req.params.id)
    const quizRow = getQuizRow(qid)
    if (!quizRow) return res.status(404).json({ error: 'Quiz not found' })

    const attemptsToRelease = all(
      `SELECT id, user_id, obtained_marks, total_marks, percentage, passed
       FROM quiz_attempts
       WHERE quiz_id=? AND status != 'in_progress' AND results_released=0`,
      [qid]
    )
    run(`UPDATE quiz_attempts SET results_released=1 WHERE quiz_id=? AND status != 'in_progress'`, [qid])

    for (const a of attemptsToRelease) {
      createNotification({
        userId: a.user_id,
        type: 'quiz_results',
        title: `Results released: ${quizRow.title}`,
        message: `You scored ${round2(a.obtained_marks)}/${round2(a.total_marks)} (${round2(a.percentage)}%).`,
        link: `/quiz-attempts/${a.id}/results`,
        courseTitle: quizRow.courseTitle || '',
        dedupeKey: `released_${a.id}`
      })
    }

    save()
    res.json({ success: true, releasedCount: attemptsToRelease.length })
  })
}
