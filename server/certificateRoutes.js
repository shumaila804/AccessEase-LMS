import { randomUUID } from 'node:crypto'

const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character])

export function initCertificateSchema({ run, one }) {
  const existed = ['certificate_rules', 'certificate_reviews', 'certificate_issuances']
    .every(name => !!one("SELECT name FROM sqlite_master WHERE type='table' AND name=?", [name]))
  run(`CREATE TABLE IF NOT EXISTS certificate_rules(
    course_id INTEGER PRIMARY KEY,
    min_completion REAL NOT NULL DEFAULT 100,
    min_quiz_score REAL,
    require_review INTEGER NOT NULL DEFAULT 0
  )`)
  run(`CREATE TABLE IF NOT EXISTS certificate_reviews(
    user_id INTEGER NOT NULL,
    course_id INTEGER NOT NULL,
    verified INTEGER NOT NULL DEFAULT 0,
    reviewed_by INTEGER NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(user_id, course_id)
  )`)
  run(`CREATE TABLE IF NOT EXISTS certificate_issuances(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL,
    course_id INTEGER NOT NULL,
    student_name TEXT NOT NULL,
    course_title TEXT NOT NULL,
    completion REAL NOT NULL,
    quiz_score REAL,
    issued_by INTEGER NOT NULL,
    issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_by INTEGER,
    revoked_at TEXT
  )`)
  run('CREATE UNIQUE INDEX IF NOT EXISTS idx_certificate_current ON certificate_issuances(user_id, course_id) WHERE revoked_at IS NULL')
  return !existed
}

export function registerCertificateRoutes({ app, auth, admin, all, one, run, save }) {
  const rulesFor = courseId => {
    const row = one('SELECT * FROM certificate_rules WHERE course_id=?', [courseId])
    return {
      minCompletion: row ? row.min_completion : 100,
      minQuizScore: row ? row.min_quiz_score : null,
      requireReview: row ? !!row.require_review : false
    }
  }
  const certificate = row => ({
    id: row.id, reference: row.reference, userId: row.user_id, courseId: row.course_id,
    studentName: row.student_name, courseTitle: row.course_title, completion: row.completion,
    quizScore: row.quiz_score, issuedAt: row.issued_at, revokedAt: row.revoked_at
  })
  const queue = (userId = null, courseId = null) => {
    const enrollments = all(`SELECT e.user_id AS userId, e.course_id AS courseId,
        u.name AS studentName, u.email, u.status AS studentStatus, c.title AS courseTitle,
        c.status AS courseStatus,
        (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.status='Published') AS totalLessons,
        (SELECT COUNT(*) FROM progress p JOIN lessons l ON l.id=p.lesson_id
          WHERE p.user_id=u.id AND l.course_id=c.id AND l.status='Published' AND p.completed=1) AS completedLessons,
        COALESCE((SELECT verified FROM certificate_reviews r WHERE r.user_id=u.id AND r.course_id=c.id),0) AS reviewed
      FROM enrollments e JOIN users u ON u.id=e.user_id JOIN courses c ON c.id=e.course_id
      WHERE u.role='student' AND u.is_demo=0
        AND (? IS NULL OR e.user_id=?) AND (? IS NULL OR e.course_id=?)
      ORDER BY u.name,c.title`, [userId, userId, courseId, courseId])
    return enrollments.map(row => {
      const rules = rulesFor(row.courseId)
      const progress = row.totalLessons ? row.completedLessons * 100 / row.totalLessons : 0
      const quizzes = all(`SELECT q.id, MAX(CASE WHEN a.status='graded' THEN a.percentage END) AS best
        FROM quizzes q LEFT JOIN quiz_attempts a ON a.quiz_id=q.id AND a.user_id=?
        WHERE q.course_id=? AND q.status='Published' GROUP BY q.id`, [row.userId, row.courseId])
      const scores = quizzes.filter(quiz => quiz.best !== null).map(quiz => quiz.best)
      const quizScore = scores.length ? Math.min(...scores) : null
      const reasons = []
      if (row.studentStatus !== 'active') reasons.push('Student account is suspended')
      if (row.courseStatus !== 'Published') reasons.push('Course is not published')
      if (!row.totalLessons) reasons.push('No published lessons')
      else if (progress < rules.minCompletion) reasons.push(`Completion below ${rules.minCompletion}%`)
      if (rules.minQuizScore !== null) {
        if (!quizzes.length) reasons.push('No published quiz available')
        else if (scores.length !== quizzes.length) reasons.push('A graded attempt is required for every published quiz')
        else if (quizScore < rules.minQuizScore) reasons.push(`Quiz score below ${rules.minQuizScore}%`)
      }
      if (rules.requireReview && !row.reviewed) reasons.push('Attendance/lab verification required')
      const current = one('SELECT * FROM certificate_issuances WHERE user_id=? AND course_id=? AND revoked_at IS NULL', [row.userId, row.courseId])
      return {
        userId: row.userId, courseId: row.courseId, studentName: row.studentName, email: row.email,
        courseTitle: row.courseTitle, completion: Math.floor(progress * 100) / 100, quizScore,
        reviewed: !!row.reviewed, rules, reasons,
        status: current ? 'Issued' : reasons.length ? 'Pending Review' : 'Eligible',
        issuance: current ? certificate(current) : null
      }
    })
  }
  const findQueueEntry = (userId, courseId) => queue(userId, courseId)[0]
  const validId = value => Number.isInteger(Number(value)) && Number(value) > 0

  const student = (req, res, next) => req.user.role === 'student'
    ? next()
    : res.status(403).json({ error: 'Student access required' })
  const ownedCertificate = (id, userId) => validId(id)
    ? one('SELECT * FROM certificate_issuances WHERE id=? AND user_id=?', [Number(id), userId])
    : null

  app.get('/api/student/certificates', auth, student, (req, res) => {
    const records = all('SELECT * FROM certificate_issuances WHERE user_id=? AND revoked_at IS NULL ORDER BY issued_at DESC,id DESC', [req.user.id])
    res.json(records.map(certificate))
  })

  app.get('/api/student/certificates/:id/verify', auth, student, (req, res) => {
    const record = ownedCertificate(req.params.id, req.user.id)
    if (!record) return res.status(404).json({ error: 'Certificate not found' })
    res.json({ status: record.revoked_at ? 'revoked' : 'issued', checkedAt: new Date().toISOString() })
  })

  app.get('/api/student/certificates/:id/download', auth, student, (req, res) => {
    const record = ownedCertificate(req.params.id, req.user.id)
    if (!record) return res.status(404).json({ error: 'Certificate not found' })
    if (record.revoked_at) return res.status(410).json({ error: 'This certificate has been revoked' })
    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AccessEase certificate</title>
<style>body{font-family:Inter,Arial,sans-serif;color:#0f172a;margin:2rem}main{border:3px solid #0a192f;padding:3rem;text-align:center}h1{color:#0a192f}strong{font-size:1.5rem}.note{font-size:.875rem}</style></head>
<body><main><p>AccessEase · Accessible LMS</p><h1>Certificate of Completion</h1>
<p>Presented to</p><p><strong>${escapeHtml(record.student_name)}</strong></p><p>for the course</p>
<p><strong>${escapeHtml(record.course_title)}</strong></p><p>Issued: ${escapeHtml(record.issued_at)} UTC</p>
<p>Reference: ${escapeHtml(record.reference)}</p>
<p class="note">Issued at download time. Verify current status in your AccessEase account; a printed copy cannot show later revocation.</p>
<p class="note">Use your browser’s Print command to print or save as PDF.</p></main></body></html>`
    res.set({
      'Content-Disposition': `attachment; filename="accessease-certificate-${record.id}.html"`,
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    })
    res.type('html').send(html)
  })

  app.get('/api/admin/certificates', auth, admin, (req, res) => {
    const courses = all("SELECT id,title,status FROM courses ORDER BY title,id")
      .map(course => ({ ...course, rules: rulesFor(course.id) }))
    const entries = queue()
    const history = all('SELECT * FROM certificate_issuances ORDER BY id DESC').map(certificate)
    res.json({ courses, entries, history })
  })

  app.get('/api/admin/certificates/summary', auth, admin, (req, res) => {
    const entries = queue()
    res.json({
      eligible: entries.filter(entry => entry.status === 'Eligible').length,
      pending: entries.filter(entry => entry.status === 'Pending Review').length,
      issued: one('SELECT COUNT(*) AS count FROM certificate_issuances WHERE revoked_at IS NULL').count
    })
  })

  app.put('/api/admin/certificates/rules/:courseId', auth, admin, (req, res) => {
    if (!validId(req.params.courseId)) return res.status(400).json({ error: 'Invalid course' })
    const courseId = Number(req.params.courseId)
    if (!one('SELECT id FROM courses WHERE id=?', [courseId])) return res.status(404).json({ error: 'Course not found' })
    const { minCompletion, minQuizScore, requireReview } = req.body || {}
    if (typeof minCompletion !== 'number' || !Number.isFinite(minCompletion) || minCompletion < 0 || minCompletion > 100 ||
        (minQuizScore !== null && (typeof minQuizScore !== 'number' || !Number.isFinite(minQuizScore) || minQuizScore < 0 || minQuizScore > 100)) ||
        typeof requireReview !== 'boolean') return res.status(400).json({ error: 'Enter valid percentages between 0 and 100 and a review setting' })
    run(`INSERT INTO certificate_rules(course_id,min_completion,min_quiz_score,require_review) VALUES(?,?,?,?)
      ON CONFLICT(course_id) DO UPDATE SET min_completion=excluded.min_completion,
      min_quiz_score=excluded.min_quiz_score,require_review=excluded.require_review`,
    [courseId, minCompletion, minQuizScore, requireReview ? 1 : 0])
    save()
    res.json({ success: true })
  })

  app.put('/api/admin/certificates/review/:courseId/:userId', auth, admin, (req, res) => {
    if (!validId(req.params.userId) || !validId(req.params.courseId) || typeof req.body?.verified !== 'boolean') {
      return res.status(400).json({ error: 'Invalid review request' })
    }
    const userId = Number(req.params.userId), courseId = Number(req.params.courseId)
    if (!findQueueEntry(userId, courseId)) return res.status(404).json({ error: 'Student enrollment not found' })
    run(`INSERT INTO certificate_reviews(user_id,course_id,verified,reviewed_by,updated_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP)
      ON CONFLICT(user_id,course_id) DO UPDATE SET verified=excluded.verified,
      reviewed_by=excluded.reviewed_by,updated_at=CURRENT_TIMESTAMP`, [userId, courseId, req.body.verified ? 1 : 0, req.user.id])
    save()
    res.json({ success: true })
  })

  app.post('/api/admin/certificates/issue/:courseId/:userId', auth, admin, (req, res) => {
    if (!validId(req.params.userId) || !validId(req.params.courseId)) return res.status(400).json({ error: 'Invalid issuance request' })
    const entry = findQueueEntry(Number(req.params.userId), Number(req.params.courseId))
    if (!entry) return res.status(404).json({ error: 'Student enrollment not found' })
    if (entry.status !== 'Eligible') return res.status(409).json({ error: entry.status === 'Issued' ? 'Certificate is already issued' : `Not eligible: ${entry.reasons.join('; ')}` })
    run(`INSERT INTO certificate_issuances(reference,user_id,course_id,student_name,course_title,completion,quiz_score,issued_by)
      VALUES(?,?,?,?,?,?,?,?)`, [`AE-${randomUUID()}`, entry.userId, entry.courseId, entry.studentName, entry.courseTitle, entry.completion, entry.quizScore, req.user.id])
    const issued = one('SELECT * FROM certificate_issuances WHERE id=last_insert_rowid()')
    save()
    res.status(201).json({ issuance: certificate(issued) })
  })

  app.post('/api/admin/certificates/:id/revoke', auth, admin, (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid certificate' })
    const existing = one('SELECT * FROM certificate_issuances WHERE id=?', [Number(req.params.id)])
    if (!existing) return res.status(404).json({ error: 'Certificate not found' })
    if (existing.revoked_at) return res.status(409).json({ error: 'Certificate is already revoked' })
    run('UPDATE certificate_issuances SET revoked_at=CURRENT_TIMESTAMP,revoked_by=? WHERE id=?', [req.user.id, existing.id])
    save()
    res.json({ success: true })
  })
}
