import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import initSqlJs from 'sql.js'
import rateLimit from 'express-rate-limit'
import dotenv from 'dotenv'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { allCourses, formatLessonMarkdown } from './seedData.js'
import { initQuizSchema, deleteCourseQuizData, registerQuizAndNotificationRoutes } from './quizRoutes.js'
import { groupRecentActivity } from './dashboardActivity.js'
import { DEMO_DASHBOARD_NAMES, seedDemoDashboard } from './demoDashboardSeed.js'
import { initCertificateSchema, registerCertificateRoutes } from './certificateRoutes.js'
import { getYoutubeVideoId } from '../client/src/youtube.js'

dotenv.config()
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.join(__dirname, 'data')
fs.mkdirSync(dataDir, { recursive: true })
const dbPath = process.env.DB_PATH || path.join(dataDir, 'accessease.sqlite')
const app = express()
const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173'
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || origin === allowedOrigin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return callback(null, true)
    }
    return callback(null, false)
  }
}))
app.use(express.json({ limit: '1mb' }))
const PORT = process.env.PORT || 5000

const isProduction = process.env.NODE_ENV === 'production'
const configuredSecret = process.env.JWT_SECRET

if (
  isProduction &&
  (
    !configuredSecret ||
    configuredSecret.length < 32 ||
    configuredSecret === 'replace-this-with-a-long-random-secret-before-real-deployment'
  )
) {
  throw new Error('A strong JWT_SECRET of at least 32 characters is required in production')
}

const SECRET = configuredSecret || 'development-only-change-this-secret'

const realStudentsOnly = process.env.SEED_DEMO_DASHBOARD === '1' ? '' : ' AND u.is_demo=0'

let db
const save = () => fs.writeFileSync(dbPath, Buffer.from(db.export()))
const run = (sql, params = []) => db.run(sql, params)
const all = (sql, params = []) => db.exec(sql, params).flatMap(x => x.values.map(row => Object.fromEntries(x.columns.map((c, i) => [c, row[i]]))))
const one = (sql, params = []) => all(sql, params)[0] || null
const id = () => Number(one('SELECT last_insert_rowid() AS id')?.id || 0)

const parseJsonSafe = (val, fallback = []) => {
  if (!val) return fallback
  if (Array.isArray(val)) return val
  try { return JSON.parse(val) } catch { return fallback }
}
const parseMinutes = dur => {
  const m = String(dur || '').match(/(\d+)/)
  return m ? Number(m[1]) : 15
}

const ensureColumn = (table, column, definition) => {
  const cols = all(`PRAGMA table_info(${table})`).map(c => c.name)
  if (!cols.includes(column)) {
    run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
    return true
  }
  return false
}

const seed = async () => {
  run(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'student',status TEXT NOT NULL DEFAULT 'active',created_at TEXT DEFAULT CURRENT_TIMESTAMP)`)
  run("UPDATE users SET role=CASE lower(role) WHEN 'administrator' THEN 'admin' WHEN 'student' THEN 'student' ELSE role END WHERE role IN ('Administrator', 'Student')")
  const migratedRoles = db.getRowsModified() > 0
  const addedDemoFlag = ensureColumn('users', 'is_demo', 'INTEGER NOT NULL DEFAULT 0')
  const addedLastActive = ensureColumn('users', 'last_active_at', 'TEXT')
  if (addedDemoFlag) {
    const seededStudents = [
      ['student@accessease.demo', 'Demo Student'],
      ...DEMO_DASHBOARD_NAMES.map((name, index) => [`dashboard-demo-${index + 1}@accessease.demo`, name])
    ]
    for (const [email, name] of seededStudents) {
      run("UPDATE users SET is_demo=1 WHERE lower(email)=? AND name=? AND role='student'", [email, name])
    }
  }
  run(`CREATE TABLE IF NOT EXISTS preferences(user_id INTEGER PRIMARY KEY,fontScale INTEGER DEFAULT 100,lineSpacing REAL DEFAULT 1.5,letterSpacing REAL DEFAULT 0,wordSpacing REAL DEFAULT 0,theme TEXT DEFAULT 'light',FOREIGN KEY(user_id) REFERENCES users(id))`)
  const addedPreferenceExtras = ensureColumn('preferences', 'extraPrefs', "TEXT NOT NULL DEFAULT '{}'")
  const hadAccessibilityUsageTable = !!one("SELECT name FROM sqlite_master WHERE type='table' AND name='accessibility_usage'")
  run(`CREATE TABLE IF NOT EXISTS accessibility_usage(
    user_id INTEGER NOT NULL,
    feature TEXT NOT NULL,
    last_used_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(user_id, feature),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`)
  run(`CREATE TABLE IF NOT EXISTS courses(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT NOT NULL,description TEXT NOT NULL,category TEXT,level TEXT,duration TEXT,status TEXT DEFAULT 'Published',created_at TEXT DEFAULT CURRENT_TIMESTAMP)`)
  run(`CREATE TABLE IF NOT EXISTS lessons(id INTEGER PRIMARY KEY AUTOINCREMENT,course_id INTEGER NOT NULL,title TEXT NOT NULL,content TEXT NOT NULL,duration TEXT,position INTEGER DEFAULT 1,FOREIGN KEY(course_id) REFERENCES courses(id))`)
  run(`CREATE TABLE IF NOT EXISTS enrollments(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,course_id INTEGER NOT NULL,enrolled_at TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,course_id))`)
  run(`CREATE TABLE IF NOT EXISTS progress(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,lesson_id INTEGER NOT NULL,completed INTEGER DEFAULT 0,completed_at TEXT,UNIQUE(user_id,lesson_id))`)

  ensureColumn('courses', 'thumbnail', "TEXT DEFAULT 'shield-lock'")
  ensureColumn('courses', 'objectives', "TEXT DEFAULT '[]'")
  ensureColumn('courses', 'resources', "TEXT DEFAULT '[]'")
  ensureColumn('lessons', 'module_number', 'INTEGER DEFAULT 1')
  ensureColumn('lessons', 'module_title', "TEXT DEFAULT 'Module 1'")
  ensureColumn('lessons', 'video_title', "TEXT DEFAULT ''")
  ensureColumn('lessons', 'video_channel', "TEXT DEFAULT ''")
  ensureColumn('lessons', 'video_url', "TEXT DEFAULT ''")
  ensureColumn('lessons', 'status', "TEXT DEFAULT 'Published'")
  ensureColumn('progress', 'started_at', 'TEXT')

  run(`CREATE TABLE IF NOT EXISTS assignments(id INTEGER PRIMARY KEY AUTOINCREMENT,course_id INTEGER NOT NULL,title TEXT NOT NULL,problem TEXT NOT NULL,objectives TEXT DEFAULT '[]',instructions TEXT DEFAULT '[]',deliverables TEXT DEFAULT '',position INTEGER DEFAULT 1,FOREIGN KEY(course_id) REFERENCES courses(id))`)
  run(`CREATE TABLE IF NOT EXISTS assignment_submissions(id INTEGER PRIMARY KEY AUTOINCREMENT,assignment_id INTEGER NOT NULL,user_id INTEGER NOT NULL,status TEXT DEFAULT 'Not Started',response_text TEXT DEFAULT '',updated_at TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE(assignment_id,user_id))`)

  const hadCalendarTable = !!one("SELECT name FROM sqlite_master WHERE type='table' AND name='calendar_events'")
  run(`CREATE TABLE IF NOT EXISTS calendar_events(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    event_type TEXT NOT NULL DEFAULT 'General Event',
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    course_id INTEGER,
    user_id INTEGER NOT NULL,
    is_course_wide INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(course_id) REFERENCES courses(id) ON DELETE SET NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`)
  run(`CREATE INDEX IF NOT EXISTS idx_calendar_events_start_time ON calendar_events(start_time)`)
  run(`CREATE INDEX IF NOT EXISTS idx_calendar_events_user_id ON calendar_events(user_id)`)
  run(`CREATE INDEX IF NOT EXISTS idx_calendar_events_course_id ON calendar_events(course_id)`)

  const createdQuizTables = initQuizSchema({ run, one, ensureColumn })
  const createdCertificateTables = initCertificateSchema({ run, one })

  let changed = !hadCalendarTable || !hadAccessibilityUsageTable || createdQuizTables || createdCertificateTables || addedDemoFlag || addedLastActive || addedPreferenceExtras || migratedRoles

  if (!one('SELECT id FROM users LIMIT 1')) {
    const student = await bcrypt.hash('Student123!', 10), admin = await bcrypt.hash('Admin123!', 10)
    run('INSERT INTO users(name,email,password_hash,role,is_demo) VALUES(?,?,?,?,1)', ['Demo Student', 'student@accessease.demo', student, 'student'])
    run('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)', ['AccessEase Admin', 'admin@accessease.demo', admin, 'admin'])
    run('INSERT OR IGNORE INTO preferences(user_id,fontScale,lineSpacing,letterSpacing,wordSpacing,theme) VALUES(1,100,1.5,0,0,\'light\')')
    run('INSERT OR IGNORE INTO preferences(user_id,fontScale,lineSpacing,letterSpacing,wordSpacing,theme) VALUES(2,100,1.5,0,0,\'light\')')
    changed = true
  }

  // Seed the 5 comprehensive BS Cyber Security courses if not already present
  const hasExpandedCatalog = one("SELECT id FROM courses WHERE title = 'Cybersecurity Fundamentals' LIMIT 1")
  if (!hasExpandedCatalog) {
    run('DELETE FROM progress')
    run('DELETE FROM enrollments')
    run('DELETE FROM assignment_submissions')
    run('DELETE FROM assignments')
    run('DELETE FROM lessons')
    run('DELETE FROM courses')
    run("DELETE FROM sqlite_sequence WHERE name IN ('courses','lessons','assignments','enrollments','progress','assignment_submissions')")

    const insertedCourseIds = []
    const firstCourseLessonIds = []
    const secondCourseLessonIds = []

    for (const c of allCourses) {
      run(
        `INSERT INTO courses(title,description,category,level,duration,status,thumbnail,objectives,resources) VALUES(?,?,?,?,?,?,?,?,?)`,
        [
          c.title,
          c.description,
          c.category,
          c.level,
          c.duration,
          c.status || 'Published',
          c.thumbnail || 'shield-lock',
          JSON.stringify(c.objectives || []),
          JSON.stringify(c.resources || [])
        ]
      )
      const cid = id()
      insertedCourseIds.push(cid)

      let pos = 1
      for (const mod of c.modules) {
        for (const les of mod.lessons) {
          const fullContent = formatLessonMarkdown(les)
          run(
            `INSERT INTO lessons(course_id,module_number,module_title,title,content,duration,position,video_title,video_channel,video_url,status) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
            [
              cid,
              mod.number,
              mod.title,
              les.title,
              fullContent,
              les.duration || '15 min',
              pos++,
              les.videoTitle || '',
              les.videoChannel || '',
              les.videoUrl || '',
              'Published'
            ]
          )
          const lid = id()
          if (insertedCourseIds.length === 1) firstCourseLessonIds.push(lid)
          if (insertedCourseIds.length === 2) secondCourseLessonIds.push(lid)
        }
      }

      if (Array.isArray(c.assignments)) {
        let apos = 1
        for (const a of c.assignments) {
          run(
            `INSERT INTO assignments(course_id,title,problem,objectives,instructions,deliverables,position) VALUES(?,?,?,?,?,?,?)`,
            [
              cid,
              a.title,
              a.problem,
              JSON.stringify(a.objectives || []),
              JSON.stringify(a.instructions || []),
              a.deliverables || '',
              apos++
            ]
          )
        }
      }
    }

    // Enroll demo student (id=1) in 3 courses with realistic initial progress & activity
    const studentUser = one("SELECT id FROM users WHERE lower(email)='student@accessease.demo'")
    if (studentUser) {
      const uid = studentUser.id
      run('UPDATE preferences SET fontScale=100, lineSpacing=1.5, letterSpacing=0, wordSpacing=0 WHERE user_id=?', [uid])
      if (insertedCourseIds[0]) run("INSERT OR IGNORE INTO enrollments(user_id,course_id,enrolled_at) VALUES(?,?,datetime('now','-3 days'))", [uid, insertedCourseIds[0]])
      if (insertedCourseIds[1]) run("INSERT OR IGNORE INTO enrollments(user_id,course_id,enrolled_at) VALUES(?,?,datetime('now','-2 days'))", [uid, insertedCourseIds[1]])
      if (insertedCourseIds[3]) run("INSERT OR IGNORE INTO enrollments(user_id,course_id,enrolled_at) VALUES(?,?,datetime('now','-1 day'))", [uid, insertedCourseIds[3]])

      // Complete 4 lessons in Course 1 and 1 lesson in Course 2, plus 1 started lesson
      for (let i = 0; i < Math.min(4, firstCourseLessonIds.length); i++) {
        run("INSERT OR IGNORE INTO progress(user_id,lesson_id,completed,started_at,completed_at) VALUES(?,?,1,datetime('now','-2 days'),datetime('now','-' || ? || ' hours'))", [uid, firstCourseLessonIds[i], (4 - i) * 3])
      }
      if (firstCourseLessonIds[4]) {
        run("INSERT OR IGNORE INTO progress(user_id,lesson_id,completed,started_at) VALUES(?,?,0,datetime('now','-1 hours'))", [uid, firstCourseLessonIds[4]])
      }
      if (secondCourseLessonIds[0]) {
        run("INSERT OR IGNORE INTO progress(user_id,lesson_id,completed,started_at,completed_at) VALUES(?,?,1,datetime('now','-1 day'),datetime('now','-5 hours'))", [uid, secondCourseLessonIds[0]])
      }
    }

    changed = true
  } else {
    // Synchronize verified video learning resources for all seeded lessons
    for (const c of allCourses) {
      const courseRow = one('SELECT id FROM courses WHERE title = ? LIMIT 1', [c.title])
      if (!courseRow) continue
      for (const mod of c.modules) {
        for (const les of mod.lessons) {
          const existingLesson = one(
            'SELECT id, video_title, video_channel, video_url FROM lessons WHERE course_id = ? AND title = ? LIMIT 1',
            [courseRow.id, les.title]
          )
          if (
            existingLesson &&
            (existingLesson.video_url !== (les.videoUrl || '') ||
              existingLesson.video_title !== (les.videoTitle || '') ||
              existingLesson.video_channel !== (les.videoChannel || ''))
          ) {
            run(
              'UPDATE lessons SET video_title = ?, video_channel = ?, video_url = ? WHERE id = ?',
              [les.videoTitle || '', les.videoChannel || '', les.videoUrl || '', existingLesson.id]
            )
            changed = true
          }
        }
      }
    }
  }

  // Ensure demo student and admin are enrolled in all 5 Cyber Security courses with realistic initial progress
  const publishedCourses = all("SELECT id FROM courses WHERE status='Published' ORDER BY id ASC")
  for (const demoEmail of ['student@accessease.demo', 'admin@accessease.demo']) {
    const demoUser = one('SELECT id FROM users WHERE lower(email)=?', [demoEmail])
    if (demoUser && publishedCourses.length >= 5) {
      const uid = demoUser.id
      const currentEnrollCount = one('SELECT COUNT(*) n FROM enrollments WHERE user_id=?', [uid])?.n || 0
      if (currentEnrollCount < 5) {
        publishedCourses.forEach((c, idx) => {
          run(`INSERT OR IGNORE INTO enrollments(user_id,course_id,enrolled_at) VALUES(?,?,datetime('now','-${5 - idx} days'))`, [uid, c.id])
        })
        const completedTargetByCourse = [5, 4, 3, 4, 2]
        publishedCourses.forEach((c, cIdx) => {
          const cLessons = all('SELECT id FROM lessons WHERE course_id=? ORDER BY module_number, position, id', [c.id])
          const countToComplete = completedTargetByCourse[cIdx] || 2
          for (let i = 0; i < Math.min(countToComplete, cLessons.length); i++) {
            run(
              "INSERT OR IGNORE INTO progress(user_id,lesson_id,completed,started_at,completed_at) VALUES(?,?,1,datetime('now','-3 days'),datetime('now','-' || ? || ' hours'))",
              [uid, cLessons[i].id, (cIdx + 1) * 2 + i]
            )
          }
          if (cLessons[countToComplete]) {
            run(
              "INSERT OR IGNORE INTO progress(user_id,lesson_id,completed,started_at) VALUES(?,?,0,datetime('now','-5 hours'))",
              [uid, cLessons[countToComplete].id]
            )
          }
        })
        const firstAssign = one('SELECT id FROM assignments ORDER BY id ASC LIMIT 1')
        if (firstAssign) {
          run(
            "INSERT OR IGNORE INTO assignment_submissions(assignment_id,user_id,status,response_text,updated_at) VALUES(?,?,'Completed','Completed full STRIDE threat model matrix and CIA triad security control mapping for the university portal.',datetime('now','-2 days'))",
            [firstAssign.id, uid]
          )
        }
        changed = true
      }
    }
  }

  if (process.env.SEED_DEMO_DASHBOARD === '1') {
    const inserted = await seedDemoDashboard({ all, one, run })
    if (inserted) {
      console.log(`Added ${inserted} fictional dashboard students`)
      changed = true
    }
  }
  run(`UPDATE users SET last_active_at=MAX(
    COALESCE(created_at, CURRENT_TIMESTAMP),
    COALESCE((SELECT MAX(enrolled_at) FROM enrollments WHERE user_id=users.id), created_at, CURRENT_TIMESTAMP),
    COALESCE((SELECT MAX(MAX(COALESCE(started_at, ''), COALESCE(completed_at, ''))) FROM progress WHERE user_id=users.id), created_at, CURRENT_TIMESTAMP)
  ) WHERE last_active_at IS NULL`)
  if (db.getRowsModified()) changed = true
  if (changed) save()
}

const auth = (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/, '')
  if (!token) return res.status(401).json({ error: 'Please sign in to continue' })
  let tokenUser
  try {
    tokenUser = jwt.verify(token, SECRET)
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again' })
  }
  try {
    const current = one('SELECT id,name,email,role,status FROM users WHERE id=?', [tokenUser.id])
    if (!current || current.status !== 'active') return res.status(401).json({ error: 'Account is unavailable' })
    if (!['admin', 'student'].includes(current.role)) return res.status(403).json({ error: 'Account role is not supported' })
    req.user = current
    if (current.role === 'student') {
      run("UPDATE users SET last_active_at=CURRENT_TIMESTAMP WHERE id=? AND (last_active_at IS NULL OR last_active_at<=datetime('now','-1 minute'))", [current.id])
      if (db.getRowsModified()) save()
    }
    next()
  } catch (error) {
    next(error)
  }
}
const admin = (req, res, next) => req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Administrator access required' })
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many authentication attempts. Please try again later.' } })
const tokenFor = user => jwt.sign({ id: user.id, role: user.role }, SECRET, { expiresIn: '2h' })
const prefsFor = uid => {
  const row = one('SELECT fontScale,lineSpacing,letterSpacing,wordSpacing,theme,extraPrefs FROM preferences WHERE user_id=?', [uid])
  if (!row) return { fontScale: 100, lineSpacing: 1.5, letterSpacing: 0, wordSpacing: 0, theme: 'light' }
  const { extraPrefs, ...base } = row
  let extra
  try {
    extra = JSON.parse(extraPrefs)
  } catch (error) {
    console.error('Could not read saved accessibility preferences', error)
    extra = {}
  }
  return { ...base, ...(extra && typeof extra === 'object' && !Array.isArray(extra) ? extra : {}) }
}
const recordAccessibilityUse = (uid, feature) => run(
  `INSERT INTO accessibility_usage(user_id,feature,last_used_at) VALUES(?,?,CURRENT_TIMESTAMP)
   ON CONFLICT(user_id,feature) DO UPDATE SET last_used_at=CURRENT_TIMESTAMP`,
  [uid, feature]
)

const courseStats = (uid, cid) => {
  const lessons = all(
    "SELECT id, title, duration, module_number, module_title FROM lessons WHERE course_id=? AND status='Published' ORDER BY module_number, position, id",
    [cid]
  )
  const total = lessons.length
  const completedRows = all(
    "SELECT l.id, l.duration FROM progress p JOIN lessons l ON l.id=p.lesson_id WHERE p.user_id=? AND l.course_id=? AND l.status='Published' AND p.completed=1",
    [uid, cid]
  )
  const completed = completedRows.length
  const completedIds = new Set(completedRows.map(r => r.id))
  const nextLessonRow = lessons.find(l => !completedIds.has(l.id)) || lessons[0] || null

  const moduleLessonsMap = new Map()
  for (const l of lessons) {
    const mNum = l.module_number || 1
    if (!moduleLessonsMap.has(mNum)) moduleLessonsMap.set(mNum, [])
    moduleLessonsMap.get(mNum).push(l.id)
  }
  const moduleCount = moduleLessonsMap.size || 6
  let modulesCompleted = 0
  for (const ids of moduleLessonsMap.values()) {
    if (ids.length > 0 && ids.every(lid => completedIds.has(lid))) modulesCompleted++
  }

  const lastAccessedRow = one(
    `SELECT l.id, l.title, l.module_number AS moduleNumber, l.module_title AS moduleTitle, l.duration,
            p.completed, COALESCE(p.completed_at, p.started_at) AS timestamp
     FROM progress p
     JOIN lessons l ON l.id = p.lesson_id
     WHERE p.user_id = ? AND l.course_id = ? AND l.status = 'Published'
     ORDER BY COALESCE(p.completed_at, p.started_at) DESC, p.id DESC
     LIMIT 1`,
    [uid, cid]
  )

  const assignmentCount = one('SELECT COUNT(*) n FROM assignments WHERE course_id=?', [cid])?.n || 0
  const completedMinutes = completedRows.reduce((acc, r) => acc + parseMinutes(r.duration), 0)
  const progress = total ? Math.round((completed / total) * 100) : 0
  const learningStatus =
    total > 0 && completed >= total
      ? 'Completed'
      : completed > 0 || Boolean(lastAccessedRow)
      ? 'In Progress'
      : 'Not Started'

  return {
    total,
    completed,
    progress,
    learningStatus,
    moduleCount,
    modulesCompleted,
    lessonCount: total,
    assignmentCount,
    completedMinutes,
    nextLessonId: nextLessonRow?.id || null,
    nextLesson: nextLessonRow
      ? {
          id: nextLessonRow.id,
          title: nextLessonRow.title,
          moduleNumber: nextLessonRow.module_number || 1,
          moduleTitle: nextLessonRow.module_title || `Module ${nextLessonRow.module_number || 1}`,
          duration: nextLessonRow.duration || '15 min'
        }
      : null,
    lastAccessedLesson: lastAccessedRow
      ? {
          id: lastAccessedRow.id,
          title: lastAccessedRow.title,
          moduleNumber: lastAccessedRow.moduleNumber || 1,
          moduleTitle: lastAccessedRow.moduleTitle || `Module ${lastAccessedRow.moduleNumber || 1}`,
          duration: lastAccessedRow.duration || '15 min',
          completed: Number(lastAccessedRow.completed) === 1,
          timestamp: lastAccessedRow.timestamp || null
        }
      : null,
    lastActivityAt: lastAccessedRow?.timestamp || null
  }
}

const formatCourseRow = (c, uid) => ({
  ...c,
  objectives: parseJsonSafe(c.objectives, []),
  resources: parseJsonSafe(c.resources, []),
  ...courseStats(uid, c.id)
})

app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'AccessEase API' }))

registerCertificateRoutes({ app, auth, admin, all, one, run, save })

app.post('/api/auth/register', authLimit, async (req, res, next) => {
  try {
    const { fullName, name = fullName, email, password } = req.body || {}
    if (typeof name !== 'string' || name.trim().length < 2 || typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email.trim()) || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Enter a name, valid email and password with at least 8 characters' })
    }
    if (one('SELECT id FROM users WHERE lower(email)=lower(?)', [email.trim()])) {
      return res.status(409).json({ error: 'An account with this email already exists' })
    }
    const hash = await bcrypt.hash(password, 12)
    run('INSERT INTO users(name,email,password_hash,role,last_active_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP)', [name.trim(), email.trim().toLowerCase(), hash, 'student'])
    const uid = id()
    run('INSERT INTO preferences(user_id) VALUES(?)', [uid])
    save()
    const user = one('SELECT id,name,email,role,created_at AS createdAt,last_active_at AS lastActive FROM users WHERE id=?', [uid])
    res.status(201).json({ token: tokenFor(user), user, preferences: prefsFor(uid) })
  } catch (err) { next(err) }
})

app.post('/api/auth/login', authLimit, async (req, res, next) => {
  try {
    const { email, password } = req.body || {}
    const user = one('SELECT * FROM users WHERE lower(email)=lower(?)', [email || ''])
    if (!user || user.status !== 'active' || !(await bcrypt.compare(password || '', user.password_hash))) {
      return res.status(401).json({ error: 'Email or password is incorrect' })
    }
    if (!['admin', 'student'].includes(user.role)) return res.status(403).json({ error: 'Account role is not supported' })
    let changed = false
    if (user.role === 'student') {
      run('UPDATE users SET last_active_at=CURRENT_TIMESTAMP WHERE id=?', [user.id])
      changed = true
    }
    const safe = { id: user.id, name: user.name, email: user.email, role: user.role }
    if (!one('SELECT user_id FROM preferences WHERE user_id=?', [user.id])) {
      run('INSERT INTO preferences(user_id) VALUES(?)', [user.id])
      changed = true
    }
    if (changed) save()
    res.json({ token: tokenFor(safe), user: safe, preferences: prefsFor(user.id) })
  } catch (err) { next(err) }
})

app.get('/api/auth/me', auth, (req, res) => {
  const { id, name, email, role } = req.user
  res.json({ user: { id, name, email, role } })
})

app.get('/api/preferences', auth, (req, res) => res.json(prefsFor(req.user.id)))
app.post('/api/accessibility/usage', auth, (req, res) => {
  const { feature } = req.body || {}
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required' })
  if (!['text_to_speech', 'keyboard'].includes(feature)) {
    return res.status(400).json({ error: 'Unsupported accessibility feature' })
  }
  recordAccessibilityUse(req.user.id, feature)
  save()
  res.status(204).end()
})
app.put('/api/preferences', auth, (req, res) => {
  const p = req.body || {}
  const font = Math.min(200, Math.max(90, Number(p.fontScale) || 100))
  const line = Math.min(2.2, Math.max(1.2, Number(p.lineSpacing) || 1.5))
  const letter = Math.min(3, Math.max(0, Number(p.letterSpacing) || 0))
  const word = Math.min(8, Math.max(0, Number(p.wordSpacing) || 0))
  const theme = ['light', 'dark', 'contrast'].includes(p.theme) ? p.theme : 'light'
  const current = prefsFor(req.user.id)
  const extras = {}
  for (const key of ['underlineLinks', 'focusBorders', 'reduceMotion', 'keyboardPrompts', 'audioDescriptions']) {
    if (typeof p[key] === 'boolean') extras[key] = p[key]
    else if (typeof current[key] === 'boolean') extras[key] = current[key]
  }
  for (const [key, values] of Object.entries({
    themeColor: ['navy', 'emerald', 'plum', 'teal'],
    colorVision: ['none', 'protanopia', 'deuteranopia', 'tritanopia']
  })) {
    if (values.includes(p[key])) extras[key] = p[key]
    else if (values.includes(current[key])) extras[key] = current[key]
  }
  if (typeof p.letterSpacingEm === 'number' && Number.isFinite(p.letterSpacingEm)) {
    extras.letterSpacingEm = Math.min(0.23, Math.max(0, p.letterSpacingEm))
  } else if (typeof current.letterSpacingEm === 'number' && (p.letterSpacing === undefined || letter === current.letterSpacing)) {
    extras.letterSpacingEm = current.letterSpacingEm
  }
  const speech = { ...(current.speech || {}) }
  if (p.speech && typeof p.speech === 'object' && !Array.isArray(p.speech)) {
    if (typeof p.speech.readingAloud === 'boolean') speech.readingAloud = p.speech.readingAloud
    for (const [key, min, max] of [['rate', 0.5, 2], ['pitch', 0.5, 2], ['volume', 0, 1]]) {
      if (typeof p.speech[key] === 'number' && Number.isFinite(p.speech[key])) speech[key] = Math.min(max, Math.max(min, p.speech[key]))
    }
    if (typeof p.speech.voice === 'string' && p.speech.voice.length <= 512) speech.voice = p.speech.voice
  }
  if (Object.keys(speech).length) extras.speech = speech
  run(
    `INSERT INTO preferences(user_id,fontScale,lineSpacing,letterSpacing,wordSpacing,theme,extraPrefs) VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET fontScale=excluded.fontScale,lineSpacing=excluded.lineSpacing,letterSpacing=excluded.letterSpacing,wordSpacing=excluded.wordSpacing,theme=excluded.theme,extraPrefs=excluded.extraPrefs`,
    [req.user.id, font, line, letter, word, theme, JSON.stringify(extras)]
  )
  if (req.user.role === 'student') {
    if (theme === 'contrast') recordAccessibilityUse(req.user.id, 'high_contrast')
    if (font > 125) recordAccessibilityUse(req.user.id, 'large_text')
  }
  save()
  res.json(prefsFor(req.user.id))
})

app.get('/api/dashboard', auth, (req, res) => {
  const rows = all(
    `SELECT c.*, 1 AS enrolled FROM courses c JOIN enrollments e ON e.course_id=c.id WHERE e.user_id=? AND c.status='Published' ORDER BY c.id ASC`,
    [req.user.id]
  ).map(c => formatCourseRow(c, req.user.id))

  const featured = all(
    `SELECT c.*, 0 AS enrolled FROM courses c WHERE c.status='Published' AND c.id NOT IN (SELECT course_id FROM enrollments WHERE user_id=?) ORDER BY c.id ASC`,
    [req.user.id]
  ).map(c => formatCourseRow(c, req.user.id))

  const allPublished = all(
    `SELECT c.*, CASE WHEN e.id IS NULL THEN 0 ELSE 1 END enrolled
     FROM courses c
     LEFT JOIN enrollments e ON e.course_id=c.id AND e.user_id=?
     WHERE c.status='Published'
     ORDER BY c.id ASC`,
    [req.user.id]
  ).map(c => formatCourseRow(c, req.user.id))

  const completedLessons = all(
    `SELECT l.id, l.title, l.duration, c.id AS courseId, c.title AS courseTitle, p.completed_at AS timestamp
     FROM progress p
     JOIN lessons l ON l.id=p.lesson_id
     JOIN courses c ON c.id=l.course_id
     WHERE p.user_id=? AND p.completed=1 AND c.status='Published'
     ORDER BY p.completed_at DESC`,
    [req.user.id]
  )

  const startedLessons = all(
    `SELECT l.id, l.title, c.id AS courseId, c.title AS courseTitle, p.started_at AS timestamp
     FROM progress p
     JOIN lessons l ON l.id=p.lesson_id
     JOIN courses c ON c.id=l.course_id
     WHERE p.user_id=? AND p.completed=0 AND p.started_at IS NOT NULL AND c.status='Published'
     ORDER BY p.started_at DESC LIMIT 4`,
    [req.user.id]
  )

  const recentEnrollments = all(
    `SELECT c.id AS courseId, c.title AS courseTitle, e.enrolled_at AS timestamp
     FROM enrollments e
     JOIN courses c ON c.id=e.course_id
     WHERE e.user_id=? AND c.status='Published'
     ORDER BY e.enrolled_at DESC LIMIT 4`,
    [req.user.id]
  )

  const recentSubmissions = all(
    `SELECT a.id AS assignmentId, a.title AS assignmentTitle, c.id AS courseId, c.title AS courseTitle, s.updated_at AS timestamp
     FROM assignment_submissions s
     JOIN assignments a ON a.id=s.assignment_id
     JOIN courses c ON c.id=a.course_id
     WHERE s.user_id=? AND s.status IN ('Completed','In Progress') AND c.status='Published'
     ORDER BY s.updated_at DESC LIMIT 4`,
    [req.user.id]
  )

  const activities = [
    ...completedLessons.slice(0, 2).map(x => ({
      id: `comp-${x.id}`,
      type: 'completed',
      title: x.title,
      label: `Completed: ${x.title}`,
      courseTitle: x.courseTitle,
      link: `/lesson/${x.id}`,
      timestamp: x.timestamp
    })),
    ...startedLessons.slice(0, 1).map(x => ({
      id: `start-${x.id}`,
      type: 'started',
      title: x.title,
      label: `Started: ${x.title}`,
      courseTitle: x.courseTitle,
      link: `/lesson/${x.id}`,
      timestamp: x.timestamp
    })),
    ...recentEnrollments.slice(0, 1).map(x => ({
      id: `enr-${x.courseId}`,
      type: 'enrolled',
      title: x.courseTitle,
      label: `Enrolled: ${x.courseTitle}`,
      courseTitle: x.courseTitle,
      link: `/course/${x.courseId}`,
      timestamp: x.timestamp
    })),
    ...recentSubmissions.slice(0, 1).map(x => ({
      id: `sub-${x.assignmentId}`,
      type: 'submitted',
      title: x.assignmentTitle,
      label: `Submitted: ${x.assignmentTitle}`,
      courseTitle: x.courseTitle,
      link: `/course/${x.courseId}`,
      timestamp: x.timestamp
    }))
  ]
    .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
    .slice(0, 5)

  const totalLessons = rows.reduce((acc, c) => acc + c.total, 0)
  const completedCount = completedLessons.length
  const totalMinutes = completedLessons.reduce((acc, l) => acc + parseMinutes(l.duration), 0)

  res.json({
    stats: {
      courses: rows.length,
      completed: completedCount,
      totalLessons,
      rate: totalLessons ? Math.round((completedCount / totalLessons) * 100) : 0,
      minutes: totalMinutes
    },
    recent: rows,
    featured,
    allCourses: allPublished,
    activities
  })
})

app.get('/api/student/dashboard-insights', auth, (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required' })
  const counts = all(`SELECT date(p.completed_at) AS day, COUNT(*) AS completed
    FROM progress p JOIN lessons l ON l.id=p.lesson_id JOIN courses c ON c.id=l.course_id
    WHERE p.user_id=? AND p.completed=1 AND p.completed_at IS NOT NULL
      AND l.status='Published' AND c.status='Published'
      AND date(p.completed_at) BETWEEN date('now','-6 days') AND date('now')
    GROUP BY date(p.completed_at)`, [req.user.id])
  const countByDay = new Map(counts.map(row => [row.day, row.completed]))
  const today = new Date()
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  const weekly = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start - (6 - index) * 86400000).toISOString().slice(0, 10)
    return { date, completed: countByDay.get(date) || 0 }
  })
  const lessons = all(`SELECT l.id,l.title,c.title AS courseTitle,p.completed_at AS timestamp
    FROM progress p JOIN lessons l ON l.id=p.lesson_id JOIN courses c ON c.id=l.course_id
    WHERE p.user_id=? AND p.completed=1 AND p.completed_at IS NOT NULL
      AND l.status='Published' AND c.status='Published'
    ORDER BY p.completed_at DESC,l.id DESC LIMIT 5`, [req.user.id])
  const certificates = all(`SELECT id,course_title,issued_at FROM certificate_issuances
    WHERE user_id=? AND revoked_at IS NULL ORDER BY issued_at DESC,id DESC LIMIT 5`, [req.user.id])
  const achievements = [
    ...lessons.map(row => ({ id: `lesson-${row.id}`, title: `Completed ${row.title}`, detail: row.courseTitle, timestamp: row.timestamp, link: `/lesson/${row.id}` })),
    ...certificates.map(row => ({ id: `certificate-${row.id}`, title: 'Certificate issued', detail: row.course_title, timestamp: row.issued_at, link: '/student/certificates' }))
  ].sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)) || Number(b.id.startsWith('certificate-')) - Number(a.id.startsWith('certificate-'))).slice(0, 5)
  res.json({ weekly, achievements })
})

app.get('/api/courses', auth, (req, res) => {
  const list = all(
    `SELECT c.*, CASE WHEN e.id IS NULL THEN 0 ELSE 1 END enrolled, e.enrolled_at AS enrolledAt
     FROM courses c
     LEFT JOIN enrollments e ON e.course_id=c.id AND e.user_id=?
     WHERE c.status='Published'
     ORDER BY c.id ASC`,
    [req.user.id]
  ).map(c => formatCourseRow(c, req.user.id))
  res.json(list)
})

app.get('/api/my-courses', auth, (req, res) => {
  const enrolledCourses = all(
    `SELECT c.*, 1 AS enrolled, e.enrolled_at AS enrolledAt
     FROM courses c
     JOIN enrollments e ON e.course_id=c.id
     WHERE e.user_id=? AND c.status='Published'
     ORDER BY e.enrolled_at DESC, c.id ASC`,
    [req.user.id]
  )
    .map(c => formatCourseRow(c, req.user.id))
    .sort((a, b) => {
      const aTime = String(a.lastActivityAt || a.enrolledAt || '')
      const bTime = String(b.lastActivityAt || b.enrolledAt || '')
      return bTime.localeCompare(aTime)
    })

  const totalEnrolled = enrolledCourses.length
  const completed = enrolledCourses.filter(c => c.learningStatus === 'Completed').length
  const inProgress = enrolledCourses.filter(c => c.learningStatus === 'In Progress').length
  const notStarted = enrolledCourses.filter(c => c.learningStatus === 'Not Started').length
  const totalLessons = enrolledCourses.reduce((sum, c) => sum + (c.total || 0), 0)
  const completedLessons = enrolledCourses.reduce((sum, c) => sum + (c.completed || 0), 0)
  const overallProgress = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0

  const continueCourse =
    enrolledCourses.find(c => c.learningStatus === 'In Progress') ||
    enrolledCourses.find(c => c.learningStatus === 'Not Started') ||
    enrolledCourses[0] ||
    null

  res.json({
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
  })
})

app.get('/api/courses/:id', auth, (req, res) => {
  const c = one(
    req.user.role === 'admin'
      ? 'SELECT * FROM courses WHERE id=?'
      : "SELECT * FROM courses WHERE id=? AND status='Published'",
    [req.params.id]
  )
  if (!c) return res.status(404).json({ error: 'Course not found' })

  const enrolled = !!one('SELECT id FROM enrollments WHERE user_id=? AND course_id=?', [req.user.id, c.id])
  const lessons = all(
    req.user.role === 'admin'
      ? 'SELECT id,course_id,module_number,module_title,title,duration,position,video_title,video_channel,video_url,status FROM lessons WHERE course_id=? ORDER BY module_number, position, id'
      : "SELECT id,course_id,module_number,module_title,title,duration,position,video_title,video_channel,video_url,status FROM lessons WHERE course_id=? AND status='Published' ORDER BY module_number, position, id",
    [c.id]
  ).map(l => ({
    ...l,
    completed: !!one('SELECT id FROM progress WHERE user_id=? AND lesson_id=? AND completed=1', [req.user.id, l.id])
  }))

  const moduleMap = new Map()
  for (const l of lessons) {
    const mNum = l.module_number || 1
    if (!moduleMap.has(mNum)) {
      moduleMap.set(mNum, {
        number: mNum,
        title: l.module_title || `Module ${mNum}`,
        lessons: []
      })
    }
    moduleMap.get(mNum).lessons.push(l)
  }
  const modules = Array.from(moduleMap.values()).sort((a, b) => a.number - b.number)

  const assignments = all('SELECT * FROM assignments WHERE course_id=? ORDER BY position, id', [c.id]).map(a => {
    const sub = one('SELECT status, response_text, updated_at FROM assignment_submissions WHERE assignment_id=? AND user_id=?', [a.id, req.user.id])
    return {
      ...a,
      objectives: parseJsonSafe(a.objectives, []),
      instructions: parseJsonSafe(a.instructions, []),
      submissionStatus: sub?.status || 'Not Started',
      responseText: sub?.response_text || '',
      updatedAt: sub?.updated_at || null
    }
  })

  const completedCount = lessons.filter(l => l.completed).length
  const nextLesson = lessons.find(l => !l.completed) || lessons[0] || null

  res.json({
    ...c,
    objectives: parseJsonSafe(c.objectives, []),
    resources: parseJsonSafe(c.resources, []),
    enrolled,
    lessons,
    modules,
    assignments,
    moduleCount: modules.length,
    completed: completedCount,
    total: lessons.length,
    progress: lessons.length ? Math.round((completedCount / lessons.length) * 100) : 0,
    nextLessonId: nextLesson?.id || null
  })
})

app.post('/api/courses/:id/enroll', auth, (req, res) => {
  const c = one("SELECT id, title FROM courses WHERE id=? AND status='Published'", [req.params.id])
  if (!c) return res.status(404).json({ error: 'Course not found' })
  const existing = one('SELECT id FROM enrollments WHERE user_id=? AND course_id=?', [req.user.id, c.id])
  if (existing) {
    return res.status(200).json({
      success: true,
      alreadyEnrolled: true,
      message: 'You are already enrolled in this course'
    })
  }
  run('INSERT INTO enrollments(user_id,course_id,enrolled_at) VALUES(?,?,CURRENT_TIMESTAMP)', [req.user.id, c.id])
  save()
  res.status(201).json({ success: true, alreadyEnrolled: false, courseId: c.id })
})

app.get('/api/lessons/:id', auth, (req, res) => {
  const l = one(
    req.user.role === 'admin'
      ? 'SELECT l.*, c.title courseTitle, c.category courseCategory FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.id=?'
      : 'SELECT l.*, c.title courseTitle, c.category courseCategory FROM lessons l JOIN courses c ON c.id=l.course_id JOIN enrollments e ON e.course_id=c.id WHERE l.id=? AND e.user_id=? AND c.status="Published" AND l.status="Published"',
    req.user.role === 'admin' ? [req.params.id] : [req.params.id, req.user.id]
  )
  if (!l) return res.status(404).json({ error: 'Lesson not found or course enrollment required' })

  const existingProg = one('SELECT id, completed, started_at FROM progress WHERE user_id=? AND lesson_id=?', [req.user.id, l.id])
  if (!existingProg) {
    run('INSERT INTO progress(user_id,lesson_id,completed,started_at) VALUES(?,?,0,CURRENT_TIMESTAMP)', [req.user.id, l.id])
    save()
  } else if (Number(existingProg.completed) === 0) {
    run('UPDATE progress SET started_at=CURRENT_TIMESTAMP WHERE id=?', [existingProg.id])
    save()
  }

  const courseLessons = all(
    req.user.role === 'admin'
      ? 'SELECT id,title,module_number,module_title,duration,position FROM lessons WHERE course_id=? ORDER BY module_number, position, id'
      : "SELECT id,title,module_number,module_title,duration,position FROM lessons WHERE course_id=? AND status='Published' ORDER BY module_number, position, id",
    [l.course_id]
  ).map(item => ({
    ...item,
    completed: !!one('SELECT id FROM progress WHERE user_id=? AND lesson_id=? AND completed=1', [req.user.id, item.id])
  }))

  const idx = courseLessons.findIndex(item => item.id === l.id)
  const prevLessonId = idx > 0 ? courseLessons[idx - 1].id : null
  const nextLessonId = idx >= 0 && idx < courseLessons.length - 1 ? courseLessons[idx + 1].id : null

  res.json({
    ...l,
    courseId: l.course_id,
    completed: !!existingProg?.completed,
    courseLessons,
    prevLessonId,
    nextLessonId
  })
})

app.post('/api/lessons/:id/complete', auth, (req, res) => {
  const l = one(
    req.user.role === 'admin'
      ? 'SELECT l.id, l.course_id FROM lessons l WHERE l.id=?'
      : 'SELECT l.id, l.course_id FROM lessons l JOIN enrollments e ON e.course_id=l.course_id WHERE l.id=? AND e.user_id=?',
    req.user.role === 'admin' ? [req.params.id] : [req.params.id, req.user.id]
  )
  if (!l) return res.status(404).json({ error: 'Enroll in the course before completing lessons' })
  run(
    `INSERT INTO progress(user_id,lesson_id,completed,started_at,completed_at) VALUES(?,?,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
     ON CONFLICT(user_id,lesson_id) DO UPDATE SET completed=1,completed_at=CURRENT_TIMESTAMP`,
    [req.user.id, l.id]
  )
  save()
  res.json({ success: true, courseStats: courseStats(req.user.id, l.course_id) })
})

app.post('/api/assignments/:id/submit', auth, (req, res) => {
  const a = one('SELECT a.* FROM assignments a JOIN courses c ON c.id=a.course_id WHERE a.id=?', [req.params.id])
  if (!a) return res.status(404).json({ error: 'Assignment not found' })
  const enrolled = one('SELECT id FROM enrollments WHERE user_id=? AND course_id=?', [req.user.id, a.course_id])
  if (!enrolled && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Enroll in the course to update assignment status' })
  }
  const { status, responseText } = req.body || {}
  const validStatus = ['Not Started', 'In Progress', 'Completed'].includes(status) ? status : 'In Progress'
  const cleanText = String(responseText || '').slice(0, 8000)
  run(
    `INSERT INTO assignment_submissions(assignment_id,user_id,status,response_text,updated_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP)
     ON CONFLICT(assignment_id,user_id) DO UPDATE SET status=excluded.status,response_text=excluded.response_text,updated_at=CURRENT_TIMESTAMP`,
    [a.id, req.user.id, validStatus, cleanText]
  )
  save()
  res.json({ success: true, status: validStatus, responseText: cleanText })
})

app.get('/api/progress', auth, (req, res) => {
  const courses = all(
    `SELECT c.* FROM courses c JOIN enrollments e ON e.course_id=c.id WHERE e.user_id=? AND c.status='Published' ORDER BY e.enrolled_at DESC`,
    [req.user.id]
  ).map(c => {
    const s = courseStats(req.user.id, c.id)
    const assignmentsTotal = one('SELECT COUNT(*) n FROM assignments WHERE course_id=?', [c.id])?.n || 0
    const assignmentsCompleted = one(
      "SELECT COUNT(*) n FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.user_id=? AND a.course_id=? AND s.status='Completed'",
      [req.user.id, c.id]
    )?.n || 0
    return {
      id: c.id,
      title: c.title,
      category: c.category,
      level: c.level,
      duration: c.duration,
      total: s.total,
      completed: s.completed,
      progress: s.progress,
      minutes: s.completedMinutes,
      moduleCount: s.moduleCount,
      nextLessonId: s.nextLessonId,
      assignmentsTotal,
      assignmentsCompleted
    }
  })

  const completedDetails = all(
    `SELECT l.id, l.title, l.module_title AS moduleTitle, l.duration, c.title AS courseTitle, p.completed_at AS completedAt
     FROM progress p
     JOIN lessons l ON l.id=p.lesson_id
     JOIN courses c ON c.id=l.course_id
     WHERE p.user_id=? AND p.completed=1 AND c.status='Published'
     ORDER BY p.completed_at DESC`,
    [req.user.id]
  )

  const totalLessons = courses.reduce((a, c) => a + c.total, 0)
  const completed = courses.reduce((a, c) => a + c.completed, 0)
  const minutes = completedDetails.reduce((a, l) => a + parseMinutes(l.duration), 0)
  const assignmentsTotal = courses.reduce((a, c) => a + c.assignmentsTotal, 0)
  const assignmentsCompleted = courses.reduce((a, c) => a + c.assignmentsCompleted, 0)

  res.json({
    courses,
    completedDetails,
    stats: {
      courses: courses.length,
      totalLessons,
      completed,
      rate: totalLessons ? Math.round((completed / totalLessons) * 100) : 0,
      minutes,
      assignmentsTotal,
      assignmentsCompleted
    }
  })
})

app.get('/api/admin/courses', auth, admin, (req, res) => {
  const list = all(
    `SELECT c.*,
      (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id) lessonCount,
      (SELECT COUNT(DISTINCT module_number) FROM lessons l WHERE l.course_id=c.id) moduleCount,
      (SELECT COUNT(*) FROM assignments a WHERE a.course_id=c.id) assignmentCount,
      (SELECT COUNT(*) FROM enrollments e JOIN users u ON u.id=e.user_id
       WHERE e.course_id=c.id AND u.role='student'${realStudentsOnly}) enrollments,
      (SELECT COUNT(DISTINCT e.user_id) FROM enrollments e JOIN users u ON u.id=e.user_id
       WHERE e.course_id=c.id AND u.role='student'${realStudentsOnly}) studentCount,
      COALESCE((
        SELECT ROUND(AVG(CASE WHEN totals.lessonCount=0 THEN 0 ELSE totals.completedCount * 100.0 / totals.lessonCount END))
        FROM (
          SELECT e.user_id,
            (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.status='Published') lessonCount,
            (SELECT COUNT(*) FROM progress p JOIN lessons l ON l.id=p.lesson_id
             WHERE p.user_id=e.user_id AND l.course_id=c.id AND l.status='Published' AND p.completed=1) completedCount
          FROM enrollments e JOIN users u ON u.id=e.user_id
          WHERE e.course_id=c.id AND u.role='student'${realStudentsOnly}
        ) totals
      ),0) completionRate
     FROM courses c ORDER BY c.id ASC`
  ).map(c => ({
    ...c,
    objectives: parseJsonSafe(c.objectives, []),
    resources: parseJsonSafe(c.resources, []),
    lessons: all('SELECT id,course_id,module_number,module_title,title,duration,position,video_title,video_channel,video_url,status FROM lessons WHERE course_id=? ORDER BY module_number, position, id', [c.id])
  }))
  res.json(list)
})

const REPORT_TYPES = new Set(['student-progress', 'course-performance', 'accessibility-usage', 'activity-log'])
const REPORT_RANGES = new Set(['30d', '90d', '365d', 'all'])
const REPORT_STATUSES = new Set(['all', 'active', 'suspended', 'Published', 'Draft'])
const ACCESSIBILITY_FEATURES = [
  { key: 'high_contrast', label: 'High contrast' },
  { key: 'large_text', label: 'Text size above 125%' },
  { key: 'text_to_speech', label: 'Text-to-speech' },
  { key: 'keyboard', label: 'Keyboard-only navigation' }
]

const parseAdminReportFilters = query => {
  const type = query.type || 'student-progress'
  const range = query.range || '30d'
  const status = query.status || 'all'
  const rawCourseId = query.courseId || ''
  const courseId = rawCourseId ? Number(rawCourseId) : null
  if (!REPORT_TYPES.has(type)) throw new Error('Unsupported report type')
  if (!REPORT_RANGES.has(range)) throw new Error('Unsupported report date range')
  if (!REPORT_STATUSES.has(status)) throw new Error('Unsupported report status')
  if (rawCourseId && (!Number.isInteger(courseId) || courseId < 1)) throw new Error('Course ID must be a positive integer')
  const rangeDays = { '30d': 30, '90d': 90, '365d': 365 }[range]
  const cutoff = rangeDays
    ? new Date(Date.now() - rangeDays * 86400000).toISOString().slice(0, 19).replace('T', ' ')
    : null
  return { type, range, status, courseId, cutoff }
}

const reportUserStatusClause = (status, alias = 'u') => (
  ['active', 'suspended'].includes(status) ? ` AND ${alias}.status=?` : ''
)
const reportCourseStatusClause = (status, alias = 'c') => (
  ['Published', 'Draft'].includes(status) ? ` AND ${alias}.status=?` : ''
)
const studentProgressColumns = `
  (SELECT COUNT(*) FROM enrollments e JOIN courses c ON c.id=e.course_id
   JOIN lessons l ON l.course_id=c.id AND l.status='Published'
   WHERE e.user_id=u.id AND c.status='Published') totalLessons,
  (SELECT COUNT(*) FROM enrollments e JOIN courses c ON c.id=e.course_id
   JOIN lessons l ON l.course_id=c.id AND l.status='Published'
   JOIN progress p ON p.user_id=u.id AND p.lesson_id=l.id AND p.completed=1
   WHERE e.user_id=u.id AND c.status='Published') completedPublishedLessons`
const studentCompletion = row => row.totalLessons
  ? Math.round(row.completedPublishedLessons * 100 / row.totalLessons)
  : 0
const pushStatusParam = (params, status) => {
  if (['active', 'suspended'].includes(status)) params.push(status)
}

const buildAdminReport = ({ type, status, courseId, cutoff }) => {
  let rows = []
  let summary = []
  if (type === 'student-progress') {
    const params = []
    let filters = ''
    if (status === 'active' || status === 'suspended') {
      filters += ' AND u.status=?'
      params.push(status)
    }
    if (courseId) {
      filters += ' AND c.id=?'
      params.push(courseId)
    }
    if (status === 'Published' || status === 'Draft') {
      filters += ' AND c.status=?'
      params.push(status)
    }
    if (cutoff) {
      filters += ' AND e.enrolled_at>=?'
      params.push(cutoff)
    }
    rows = all(
      `SELECT u.id,u.name,u.email,u.status,c.title course,c.id courseId,
        COUNT(DISTINCT e.id) enrollments,
        COUNT(DISTINCT CASE WHEN p.completed=1 THEN p.lesson_id END) completedLessons,
        (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.status='Published') totalLessons
       FROM users u
       JOIN enrollments e ON e.user_id=u.id
       JOIN courses c ON c.id=e.course_id
       LEFT JOIN lessons l ON l.course_id=c.id AND l.status='Published'
       LEFT JOIN progress p ON p.user_id=u.id AND p.lesson_id=l.id
       WHERE u.role='student'${realStudentsOnly}${filters}
       GROUP BY u.id,c.id ORDER BY u.name,c.title`,
      params
    ).map(row => ({
      id: `${row.id}-${row.courseId}`,
      name: row.name,
      email: row.email,
      status: row.status,
      course: row.course,
      enrollments: row.enrollments,
      completedLessons: row.completedLessons,
      totalLessons: row.totalLessons,
      progress: row.totalLessons ? Math.round((row.completedLessons / row.totalLessons) * 100) : 0,
      studentKey: row.id
    }))
    summary = [
      { label: 'Students', value: new Set(rows.map(row => row.studentKey)).size },
      { label: 'Enrollments', value: rows.reduce((total, row) => total + row.enrollments, 0) },
      { label: 'Average progress', value: `${rows.length ? Math.round(rows.reduce((total, row) => total + row.progress, 0) / rows.length) : 0}%` }
    ]
    rows = rows.map(({ studentKey, ...row }) => row)
  } else if (type === 'course-performance') {
    const courseParams = []
    let courseFilters = ''
    if (courseId) {
      courseFilters += ' AND c.id=?'
      courseParams.push(courseId)
    }
    if (status === 'Published' || status === 'Draft') {
      courseFilters += ' AND c.status=?'
      courseParams.push(status)
    }
    const subqueryParams = []
    if (status === 'active' || status === 'suspended') subqueryParams.push(status)
    if (cutoff) subqueryParams.push(cutoff)
    const courses = all(
      `SELECT c.id,c.title course,c.category,c.status,
        (SELECT COUNT(DISTINCT e.user_id) FROM enrollments e JOIN users u ON u.id=e.user_id
         WHERE e.course_id=c.id AND u.role='student'${realStudentsOnly}${reportUserStatusClause(status)}${cutoff ? ' AND e.enrolled_at>=?' : ''}) students,
        (SELECT COUNT(DISTINCT l.module_number) FROM lessons l WHERE l.course_id=c.id) modules,
        (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.status='Published') lessons
       FROM courses c WHERE 1=1${courseFilters} ORDER BY c.title`,
      [...subqueryParams, ...courseParams]
    )
    rows = courses.map(course => {
      const progressParams = [course.id]
      let enrollmentFilters = ''
      if (status === 'active' || status === 'suspended') {
        enrollmentFilters += ' AND u.status=?'
        progressParams.push(status)
      }
      if (cutoff) {
        enrollmentFilters += ' AND e.enrolled_at>=?'
        progressParams.push(cutoff)
      }
      const progress = one(
        `SELECT COALESCE(ROUND(AVG(CASE WHEN totals.totalLessons=0 THEN 0 ELSE totals.completedLessons*100.0/totals.totalLessons END)),0) completion
         FROM (
           SELECT e.user_id,
             (SELECT COUNT(*) FROM lessons l WHERE l.course_id=e.course_id AND l.status='Published') totalLessons,
             (SELECT COUNT(*) FROM progress p JOIN lessons l ON l.id=p.lesson_id
              WHERE p.user_id=e.user_id AND l.course_id=e.course_id AND l.status='Published' AND p.completed=1) completedLessons
           FROM enrollments e JOIN users u ON u.id=e.user_id
           WHERE e.course_id=? AND u.role='student'${realStudentsOnly}${enrollmentFilters}
         ) totals`,
        progressParams
      )
      return { ...course, completion: Number(progress?.completion || 0) }
    })
    summary = [
      { label: 'Courses', value: rows.length },
      { label: 'Enrolled students', value: rows.reduce((total, row) => total + row.students, 0) },
      { label: 'Average completion', value: `${rows.length ? Math.round(rows.reduce((total, row) => total + row.completion, 0) / rows.length) : 0}%` }
    ]
  } else if (type === 'accessibility-usage') {
    const activeStudents = one(`SELECT COUNT(*) count FROM users u WHERE u.role='student' AND u.status='active'${realStudentsOnly}`)?.count || 0
    const params = []
    const usageStatus = status === 'suspended' ? ' AND u.status=?' : " AND u.status='active'"
    if (status === 'suspended') params.push(status)
    const timeFilter = cutoff ? ' AND au.last_used_at>=?' : ''
    if (cutoff) params.push(cutoff)
    const usageRows = all(
      `SELECT au.feature,COUNT(DISTINCT au.user_id) users
       FROM accessibility_usage au JOIN users u ON u.id=au.user_id
       WHERE u.role='student'${realStudentsOnly}${usageStatus}${timeFilter}
       GROUP BY au.feature`,
      params
    )
    const usage = new Map(usageRows.map(row => [row.feature, row.users]))
    const denominator = status === 'suspended'
      ? one(`SELECT COUNT(*) count FROM users u WHERE u.role='student' AND u.status='suspended'${realStudentsOnly}`)?.count || 0
      : activeStudents
    rows = ACCESSIBILITY_FEATURES.map(feature => {
      const users = usage.get(feature.key) || 0
      return {
        feature: feature.label,
        users,
        percentage: denominator ? Math.round((users / denominator) * 100) : 0
      }
    })
    summary = [
      { label: status === 'suspended' ? 'Suspended students' : 'Active students', value: denominator },
      { label: 'Tracked features', value: ACCESSIBILITY_FEATURES.length },
      { label: 'Feature users', value: rows.reduce((total, row) => total + row.users, 0) }
    ]
  } else {
    const params = []
    let enrollmentFilters = ''
    let completionFilters = ''
    if (status === 'active' || status === 'suspended') {
      enrollmentFilters += ' AND u.status=?'
      completionFilters += ' AND u.status=?'
    }
    if (courseId) {
      enrollmentFilters += ' AND c.id=?'
      completionFilters += ' AND c.id=?'
    }
    if (status === 'Published' || status === 'Draft') {
      enrollmentFilters += ' AND c.status=?'
      completionFilters += ' AND c.status=?'
    }
    const enrollmentParams = []
    const completionParams = []
    pushStatusParam(enrollmentParams, status)
    if (courseId) enrollmentParams.push(courseId)
    if (status === 'Published' || status === 'Draft') enrollmentParams.push(status)
    if (cutoff) {
      enrollmentFilters += ' AND e.enrolled_at>=?'
      completionFilters += ' AND p.completed_at>=?'
    }
    if (cutoff) enrollmentParams.push(cutoff)
    pushStatusParam(completionParams, status)
    if (courseId) completionParams.push(courseId)
    if (status === 'Published' || status === 'Draft') completionParams.push(status)
    if (cutoff) completionParams.push(cutoff)
    const enrollments = all(
      `SELECT e.id,u.id userId,u.name,u.email,c.id courseId,c.title course,e.enrolled_at timestamp
       FROM enrollments e JOIN users u ON u.id=e.user_id JOIN courses c ON c.id=e.course_id
       WHERE u.role='student'${realStudentsOnly}${enrollmentFilters}`,
      enrollmentParams
    ).map(row => ({ ...row, activity: 'Enrolled' }))
    const completions = all(
      `SELECT p.id,u.id userId,u.name,u.email,c.id courseId,c.title course,p.completed_at timestamp
       FROM progress p JOIN lessons l ON l.id=p.lesson_id
       JOIN users u ON u.id=p.user_id JOIN courses c ON c.id=l.course_id
       WHERE p.completed=1 AND p.completed_at IS NOT NULL AND u.role='student'${realStudentsOnly}${completionFilters}`,
      completionParams
    ).map(row => ({ ...row, activity: 'Completed a lesson' }))
    const activityRows = [...enrollments, ...completions]
      .filter(row => !cutoff || String(row.timestamp || '') >= cutoff)
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
      .slice(0, 1000)
    summary = [
      { label: 'Activities', value: activityRows.length },
      { label: 'Students', value: new Set(activityRows.map(row => row.userId)).size },
      { label: 'Courses', value: new Set(activityRows.map(row => row.courseId)).size }
    ]
    rows = activityRows.map(row => ({
      id: `${row.activity}-${row.id}`,
      name: row.name,
      email: row.email,
      activity: row.activity,
      course: row.course,
      timestamp: row.timestamp
    }))
  }
  return { rows, summary }
}

app.get('/api/admin/reports', auth, admin, (req, res) => {
  let filters
  try {
    filters = parseAdminReportFilters(req.query)
  } catch (error) {
    return res.status(400).json({ error: error.message })
  }
  const report = buildAdminReport(filters)
  res.json({ type: filters.type, summary: report.summary, rows: report.rows })
})

const CSV_COLUMNS = {
  'student-progress': [['name', 'Student'], ['email', 'Email'], ['course', 'Course'], ['enrollments', 'Enrollments'], ['completedLessons', 'Lessons complete'], ['totalLessons', 'Total lessons'], ['progress', 'Progress'], ['status', 'Status']],
  'course-performance': [['course', 'Course'], ['category', 'Category'], ['status', 'Status'], ['students', 'Students'], ['modules', 'Modules'], ['lessons', 'Lessons'], ['completion', 'Average completion']],
  'accessibility-usage': [['feature', 'Accessibility feature'], ['users', 'Students using feature'], ['percentage', 'Active student usage']],
  'activity-log': [['name', 'Student'], ['email', 'Email'], ['activity', 'Activity'], ['course', 'Course'], ['timestamp', 'Date']]
}
const csvCell = value => {
  const text = value === null || value === undefined ? '' : String(value)
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replace(/"/g, '""')}"`
}

app.get('/api/admin/reports/export', auth, admin, (req, res) => {
  if (req.query.format !== 'csv') return res.status(400).json({ error: 'Only CSV export is supported' })
  let filters
  try {
    filters = parseAdminReportFilters(req.query)
  } catch (error) {
    return res.status(400).json({ error: error.message })
  }
  const { rows } = buildAdminReport(filters)
  const columns = CSV_COLUMNS[filters.type]
  const csv = [
    columns.map(([, label]) => csvCell(label)).join(','),
    ...rows.map(row => columns.map(([key]) => csvCell(row[key])).join(','))
  ].join('\r\n')
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="accessease-${filters.type}.csv"`)
  res.send(`\uFEFF${csv}`)
})

app.get('/api/admin/dashboard', auth, admin, (req, res) => {
  const now = new Date()
  const dateOnly = date => date.toISOString().slice(0, 10)
  const weekStart = date => {
    const day = date.getUTCDay()
    const start = new Date(date)
    start.setUTCDate(date.getUTCDate() - ((day + 6) % 7))
    start.setUTCHours(0, 0, 0, 0)
    return start
  }
  const currentWeek = weekStart(now)
  const firstWeek = new Date(currentWeek)
  firstWeek.setUTCDate(firstWeek.getUTCDate() - 7 * 7)
  const toDate = value => {
    const parsed = new Date(String(value || '').includes('T') ? value : `${String(value || '').replace(' ', 'T')}Z`)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }
  const chartWeeks = Array.from({ length: 8 }, (_, index) => {
    const start = new Date(firstWeek)
    start.setUTCDate(firstWeek.getUTCDate() + index * 7)
    return { start: dateOnly(start), label: start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }), enrollments: 0, completions: 0 }
  })
  const weekByDate = new Map(chartWeeks.map((week, index) => [week.start, index]))
  const addEvent = (rows, key) => {
    for (const row of rows) {
      const date = toDate(row.timestamp)
      if (!date) continue
      const index = weekByDate.get(dateOnly(weekStart(date)))
      if (index !== undefined) chartWeeks[index][key]++
    }
  }
  addEvent(all(
    `SELECT e.enrolled_at timestamp FROM enrollments e JOIN users u ON u.id=e.user_id WHERE u.role='student'${realStudentsOnly} AND e.enrolled_at>=?`,
    [`${chartWeeks[0].start} 00:00:00`]
  ), 'enrollments')
  addEvent(all(
    `SELECT p.completed_at timestamp FROM progress p JOIN users u ON u.id=p.user_id WHERE u.role='student'${realStudentsOnly} AND p.completed=1 AND p.completed_at>=?`,
    [`${chartWeeks[0].start} 00:00:00`]
  ), 'completions')

  const activeStudents = one(`SELECT COUNT(*) count FROM users u WHERE u.role='student' AND u.status='active'${realStudentsOnly}`)?.count || 0
  const publishedCourses = all("SELECT id FROM courses WHERE status='Published'").length
  const courseCounts = one(
    `SELECT COUNT(*) lessons,COUNT(DISTINCT l.course_id || ':' || l.module_number) modules
     FROM lessons l JOIN courses c ON c.id=l.course_id WHERE c.status='Published'`
  ) || { lessons: 0, modules: 0 }
  const enrolledProgress = all(
    `SELECT e.user_id,e.course_id,
      (SELECT COUNT(*) FROM lessons l WHERE l.course_id=e.course_id AND l.status='Published') totalLessons,
      (SELECT COUNT(*) FROM progress p JOIN lessons l ON l.id=p.lesson_id
       WHERE p.user_id=e.user_id AND l.course_id=e.course_id AND l.status='Published' AND p.completed=1) completedLessons
     FROM enrollments e JOIN users u ON u.id=e.user_id
     WHERE u.role='student' AND u.status='active'${realStudentsOnly} AND EXISTS(SELECT 1 FROM courses c WHERE c.id=e.course_id AND c.status='Published')`
  )
  const avgCompletion = enrolledProgress.length
    ? Math.round(enrolledProgress.reduce((sum, row) => sum + (row.totalLessons ? row.completedLessons * 100 / row.totalLessons : 0), 0) / enrolledProgress.length)
    : 0
  const enrollmentCount = one(`SELECT COUNT(*) count FROM enrollments e JOIN users u ON u.id=e.user_id WHERE u.role='student'${realStudentsOnly}`)?.count || 0
  const newStudents = one(`SELECT COUNT(*) count FROM users u WHERE u.role='student'${realStudentsOnly} AND u.created_at>=datetime('now','-30 days')`)?.count || 0
  const newPublished = one("SELECT COUNT(*) count FROM courses WHERE status='Published' AND created_at>=datetime('now','-30 days')")?.count || 0
  const recentEnrollments = one(`SELECT COUNT(*) count FROM enrollments e JOIN users u ON u.id=e.user_id WHERE u.role='student'${realStudentsOnly} AND e.enrolled_at>=datetime('now','-30 days')`)?.count || 0
  const recentCompletions = one(`SELECT COUNT(*) count FROM progress p JOIN users u ON u.id=p.user_id WHERE u.role='student'${realStudentsOnly} AND p.completed=1 AND p.completed_at>=datetime('now','-30 days')`)?.count || 0
  const previousEnrollments = one(`SELECT COUNT(*) count FROM enrollments e JOIN users u ON u.id=e.user_id WHERE u.role='student'${realStudentsOnly} AND e.enrolled_at>=datetime('now','-60 days') AND e.enrolled_at<datetime('now','-30 days')`)?.count || 0
  const previousCompletions = one(`SELECT COUNT(*) count FROM progress p JOIN users u ON u.id=p.user_id WHERE u.role='student'${realStudentsOnly} AND p.completed=1 AND p.completed_at>=datetime('now','-60 days') AND p.completed_at<datetime('now','-30 days')`)?.count || 0
  const previousProgress = all(
    `SELECT e.user_id,e.course_id,
      (SELECT COUNT(*) FROM lessons l WHERE l.course_id=e.course_id AND l.status='Published') totalLessons,
      (SELECT COUNT(*) FROM progress p JOIN lessons l ON l.id=p.lesson_id
       WHERE p.user_id=e.user_id AND l.course_id=e.course_id AND l.status='Published'
       AND p.completed=1 AND p.completed_at<datetime('now','-30 days')) completedLessons
     FROM enrollments e JOIN users u ON u.id=e.user_id JOIN courses c ON c.id=e.course_id
     WHERE u.role='student' AND u.status='active'${realStudentsOnly} AND c.status='Published'
     AND e.enrolled_at<datetime('now','-30 days')`
  )
  const previousAvg = previousProgress.length
    ? Math.round(previousProgress.reduce((sum, row) => sum + (row.totalLessons ? row.completedLessons * 100 / row.totalLessons : 0), 0) / previousProgress.length)
    : null

  const accessibilityRows = all(
    `SELECT feature,COUNT(DISTINCT au.user_id) users FROM accessibility_usage au
     JOIN users u ON u.id=au.user_id
     WHERE u.role='student' AND u.status='active'${realStudentsOnly} AND au.last_used_at>=datetime('now','-30 days')
     GROUP BY feature`
  )
  const accessibilityByFeature = new Map(accessibilityRows.map(row => [row.feature, row.users]))
  const accessibility = ACCESSIBILITY_FEATURES.map(feature => {
    const users = accessibilityByFeature.get(feature.key) || 0
    return { feature: feature.key, label: feature.label, users, percentage: activeStudents ? Math.round(users * 100 / activeStudents) : 0 }
  })

  const concernRows = all(
    `SELECT u.id,u.name,u.created_at,u.last_active_at,
      (SELECT MIN(e.enrolled_at) FROM enrollments e JOIN courses c ON c.id=e.course_id
       WHERE e.user_id=u.id AND c.status='Published') firstEnrollment,
      ${studentProgressColumns}
     FROM users u WHERE u.role='student' AND u.status='active'${realStudentsOnly}
     ORDER BY u.name,u.id`
  )
  const needsAttention = []
  for (const row of concernRows) {
    const progress = studentCompletion(row)
    const activityDate = toDate(row.last_active_at || row.created_at)
    const inactive = activityDate && activityDate <= new Date(Date.now() - 7 * 86400000)
    const enrolledDate = row.firstEnrollment && toDate(row.firstEnrollment)
    const stagnant = enrolledDate && enrolledDate <= new Date(Date.now() - 21 * 86400000) && row.totalLessons > 0 && progress < 10
    if (inactive || stagnant) {
      const reason = inactive ? 'Inactive for 7+ days' : 'Under 10% progress after 3 weeks'
      needsAttention.push({ id: row.id, name: row.name, reason, progress })
    }
  }

  function* activityEvents() {
    const statement = db.prepare(
      `SELECT * FROM (
       SELECT e.id id,u.id userId,c.id courseId,u.name,c.title courseTitle,NULL lessonTitle,e.enrolled_at timestamp,'enrolled' kind
       FROM enrollments e JOIN users u ON u.id=e.user_id JOIN courses c ON c.id=e.course_id
       WHERE u.role='student'${realStudentsOnly} AND e.enrolled_at IS NOT NULL
       UNION ALL
       SELECT p.id,u.id userId,c.id courseId,u.name,c.title courseTitle,l.title lessonTitle,p.completed_at timestamp,'completed' kind
       FROM progress p JOIN lessons l ON l.id=p.lesson_id JOIN courses c ON c.id=l.course_id
       JOIN users u ON u.id=p.user_id
       WHERE p.completed=1 AND p.completed_at IS NOT NULL AND u.role='student'${realStudentsOnly}
       ) ORDER BY julianday(timestamp) DESC, kind, id DESC`
    )
    try {
      while (statement.step()) yield statement.getAsObject()
    } finally {
      statement.free()
    }
  }
  const recentActivity = groupRecentActivity(activityEvents())

  const rangeEnd = now.toISOString()
  const rangeStart = firstWeek.toISOString()
  res.json({
    rangeStart,
    rangeEnd,
    stats: {
      activeStudents,
      publishedCourses,
      modules: courseCounts.modules,
      lessons: courseCounts.lessons,
      enrollments: enrollmentCount,
      avgCompletion
    },
    trends: {
      newStudents: `${newStudents} new in the last 30 days`,
      publishedCourses: `${newPublished} published in the last 30 days`,
      enrollments: `${recentEnrollments} in the last 30 days (${recentEnrollments - previousEnrollments >= 0 ? '+' : ''}${recentEnrollments - previousEnrollments} vs. prior 30 days)`,
      completions: `${recentCompletions} lessons completed in the last 30 days (${recentCompletions - previousCompletions >= 0 ? '+' : ''}${recentCompletions - previousCompletions} vs. prior 30 days)`
    },
    trendValues: {
      newStudents,
      enrollmentChange: recentEnrollments - previousEnrollments,
      completionChange: previousAvg === null ? null : avgCompletion - previousAvg
    },
    weekly: chartWeeks,
    accessibility,
    needsAttention,
    recentActivity
  })
})

app.post('/api/admin/courses', auth, admin, (req, res) => {
  const { title, description, category, level, duration, status, thumbnail, objectives, resources } = req.body || {}
  if (!title?.trim() || !description?.trim()) return res.status(400).json({ error: 'Course title and description are required' })
  const validStatus = status === 'Draft' ? 'Draft' : 'Published'
  const objArr = Array.isArray(objectives) ? objectives : String(objectives || '').split('\n').map(s => s.trim()).filter(Boolean)
  const resArr = Array.isArray(resources) ? resources : String(resources || '').split('\n').map(s => s.trim()).filter(Boolean)
  run(
    'INSERT INTO courses(title,description,category,level,duration,status,thumbnail,objectives,resources) VALUES(?,?,?,?,?,?,?,?,?)',
    [
      title.trim(),
      description.trim(),
      category || 'Core Security',
      level || 'Beginner',
      duration || '6 hours',
      validStatus,
      thumbnail || 'shield-lock',
      JSON.stringify(objArr),
      JSON.stringify(resArr)
    ]
  )
  const cid = id()
  const starter = `## Detailed Introduction\n${title.trim()} introduces core cybersecurity principles, architecture, and defensive operations.\n\n## Learning Objectives\n1. Understand key security concepts and threat models.\n2. Apply defensive engineering controls in practice.\n\n## Key Takeaways\n- Security requires layered defense-in-depth controls.\n- Verify configurations continuously.`
  run(
    'INSERT INTO lessons(course_id,module_number,module_title,title,content,duration,position,status) VALUES(?,?,?,?,?,?,?,?)',
    [cid, 1, 'Module 1: Foundations', 'Foundations of ' + title.trim(), starter, '15 min', 1, 'Published']
  )
  save()
  res.status(201).json({ id: cid })
})

app.post('/api/admin/courses/:id/duplicate', auth, admin, (req, res, next) => {
  const sourceId = Number(req.params.id)
  if (!one('SELECT id FROM courses WHERE id=?', [sourceId])) {
    return res.status(404).json({ error: 'Course not found' })
  }

  let newCourseId
  run('BEGIN TRANSACTION')
  try {
    run(`INSERT INTO courses(title,description,category,level,duration,status,thumbnail,objectives,resources)
         SELECT title || ' (copy)',description,category,level,duration,'Draft',thumbnail,objectives,resources
         FROM courses WHERE id=?`, [sourceId])
    newCourseId = id()
    run(`INSERT INTO lessons(course_id,title,content,duration,position,module_number,module_title,video_title,video_channel,video_url,status)
         SELECT ?,title,content,duration,position,module_number,module_title,video_title,video_channel,video_url,status
         FROM lessons WHERE course_id=?`, [newCourseId, sourceId])
    run(`INSERT INTO assignments(course_id,title,problem,objectives,instructions,deliverables,position)
         SELECT ?,title,problem,objectives,instructions,deliverables,position FROM assignments WHERE course_id=?`,
    [newCourseId, sourceId])
    for (const quiz of all('SELECT id FROM quizzes WHERE course_id=?', [sourceId])) {
      run(`INSERT INTO quizzes(course_id,module_number,module_title,title,description,instructions,difficulty,status,
             duration_minutes,total_marks,passing_percentage,max_attempts,available_from,due_date,randomize_questions,
             layout_mode,result_release,allow_review,show_correct_answers,created_by)
           SELECT ?,module_number,module_title,title,description,instructions,difficulty,'Draft',
             duration_minutes,total_marks,passing_percentage,max_attempts,available_from,due_date,randomize_questions,
             layout_mode,result_release,allow_review,show_correct_answers,?
           FROM quizzes WHERE id=?`, [newCourseId, req.user.id, quiz.id])
      const newQuizId = id()
      for (const question of all('SELECT id FROM quiz_questions WHERE quiz_id=?', [quiz.id])) {
        run(`INSERT INTO quiz_questions(quiz_id,question_type,question_text,marks,difficulty,explanation,expected_answers,allow_multiple_correct,position)
             SELECT ?,question_type,question_text,marks,difficulty,explanation,expected_answers,allow_multiple_correct,position
             FROM quiz_questions WHERE id=?`, [newQuizId, question.id])
        run(`INSERT INTO quiz_options(question_id,option_text,is_correct,position)
             SELECT ?,option_text,is_correct,position FROM quiz_options WHERE question_id=?`, [id(), question.id])
      }
    }
    run('COMMIT')
  } catch (error) {
    run('ROLLBACK')
    return next(error)
  }
  save()
  res.status(201).json({ id: newCourseId })
})

app.put('/api/admin/courses/:id', auth, admin, (req, res) => {
  const cid = Number(req.params.id)
  const existing = one('SELECT * FROM courses WHERE id=?', [cid])
  if (!existing) return res.status(404).json({ error: 'Course not found' })
  const { title, description, category, level, duration, status, thumbnail, objectives, resources } = req.body || {}
  const nextTitle = title?.trim() || existing.title
  const nextDesc = description?.trim() || existing.description
  const nextCat = category?.trim() || existing.category
  const nextLevel = ['Beginner', 'Intermediate', 'Advanced'].includes(level) ? level : existing.level
  const nextDur = duration?.trim() || existing.duration
  const nextStatus = ['Published', 'Draft'].includes(status) ? status : existing.status
  const nextThumb = thumbnail || existing.thumbnail || 'shield-lock'
  const nextObj = objectives !== undefined
    ? JSON.stringify(Array.isArray(objectives) ? objectives : String(objectives).split('\n').map(s => s.trim()).filter(Boolean))
    : existing.objectives
  const nextRes = resources !== undefined
    ? JSON.stringify(Array.isArray(resources) ? resources : String(resources).split('\n').map(s => s.trim()).filter(Boolean))
    : existing.resources

  run(
    `UPDATE courses SET title=?, description=?, category=?, level=?, duration=?, status=?, thumbnail=?, objectives=?, resources=? WHERE id=?`,
    [nextTitle, nextDesc, nextCat, nextLevel, nextDur, nextStatus, nextThumb, nextObj, nextRes, cid]
  )
  save()
  res.json({ success: true })
})

app.delete('/api/admin/courses/:id', auth, admin, (req, res) => {
  const cid = Number(req.params.id)
  run('DELETE FROM progress WHERE lesson_id IN (SELECT id FROM lessons WHERE course_id=?)', [cid])
  run('DELETE FROM assignment_submissions WHERE assignment_id IN (SELECT id FROM assignments WHERE course_id=?)', [cid])
  run('DELETE FROM assignments WHERE course_id=?', [cid])
  run('DELETE FROM lessons WHERE course_id=?', [cid])
  run('DELETE FROM enrollments WHERE course_id=?', [cid])
  deleteCourseQuizData(cid, { run })
  run('UPDATE calendar_events SET course_id=NULL WHERE course_id=?', [cid])
  run('DELETE FROM courses WHERE id=?', [cid])
  save()
  res.json({ success: true })
})

app.post('/api/admin/courses/:id/lessons', auth, admin, (req, res) => {
  const cid = Number(req.params.id)
  if (!one('SELECT id FROM courses WHERE id=?', [cid])) return res.status(404).json({ error: 'Course not found' })
  const { title, content, duration, module_number, module_title, position, video_title, video_channel, video_url, status } = req.body || {}
  if (!title?.trim() || !content?.trim()) return res.status(400).json({ error: 'Lesson title and content are required' })
  if (video_url !== undefined && (typeof video_url !== 'string' || (video_url.trim() && !getYoutubeVideoId(video_url)))) {
    return res.status(400).json({ error: 'Enter a valid HTTPS YouTube video URL or leave it empty' })
  }
  const maxPos = one('SELECT COALESCE(MAX(position), 0) m FROM lessons WHERE course_id=?', [cid])?.m || 0
  run(
    `INSERT INTO lessons(course_id,module_number,module_title,title,content,duration,position,video_title,video_channel,video_url,status) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
    [
      cid,
      Number(module_number) || 1,
      module_title?.trim() || `Module ${Number(module_number) || 1}`,
      title.trim(),
      content.trim(),
      duration?.trim() || '15 min',
      Number(position) || (maxPos + 1),
      video_title?.trim() || '',
      video_channel?.trim() || '',
      video_url?.trim() || '',
      status === 'Draft' ? 'Draft' : 'Published'
    ]
  )
  save()
  res.status(201).json({ id: id() })
})

app.put('/api/admin/lessons/:id', auth, admin, (req, res) => {
  const lid = Number(req.params.id)
  const existing = one('SELECT * FROM lessons WHERE id=?', [lid])
  if (!existing) return res.status(404).json({ error: 'Lesson not found' })
  const { title, content, duration, module_number, module_title, position, video_title, video_channel, video_url, status } = req.body || {}
  if (video_url !== undefined && (typeof video_url !== 'string' || (video_url.trim() && !getYoutubeVideoId(video_url)))) {
    return res.status(400).json({ error: 'Enter a valid HTTPS YouTube video URL or leave it empty' })
  }
  run(
    `UPDATE lessons SET module_number=?, module_title=?, title=?, content=?, duration=?, position=?, video_title=?, video_channel=?, video_url=?, status=? WHERE id=?`,
    [
      module_number !== undefined ? Number(module_number) : existing.module_number,
      module_title !== undefined ? module_title.trim() : existing.module_title,
      title?.trim() || existing.title,
      content?.trim() || existing.content,
      duration?.trim() || existing.duration,
      position !== undefined ? Number(position) : existing.position,
      video_title !== undefined ? video_title.trim() : existing.video_title,
      video_channel !== undefined ? video_channel.trim() : existing.video_channel,
      video_url !== undefined ? video_url.trim() : existing.video_url,
      ['Published', 'Draft'].includes(status) ? status : existing.status,
      lid
    ]
  )
  save()
  res.json({ success: true })
})

app.delete('/api/admin/lessons/:id', auth, admin, (req, res) => {
  const lid = Number(req.params.id)
  run('DELETE FROM progress WHERE lesson_id=?', [lid])
  run('DELETE FROM lessons WHERE id=?', [lid])
  save()
  res.json({ success: true })
})

app.get('/api/admin/students', auth, admin, (req, res) => {
  res.json(
    all(
      `SELECT u.id, u.name, u.email, u.role, u.status, u.created_at, u.created_at AS createdAt, u.last_active_at AS lastActive,
        (SELECT COUNT(*) FROM enrollments e WHERE e.user_id=u.id) enrollments,
        (SELECT COUNT(*) FROM progress p WHERE p.user_id=u.id AND p.completed=1) completed,
        ${studentProgressColumns}
       FROM users u WHERE u.role='student'${realStudentsOnly} ORDER BY u.name,u.id`
    ).map(({ totalLessons, completedPublishedLessons, ...student }) => ({
      ...student,
      progress: studentCompletion({ totalLessons, completedPublishedLessons })
    }))
  )
})

app.put('/api/admin/students/:id', auth, admin, (req, res) => {
  const sid = Number(req.params.id)
  const student = one("SELECT id, status FROM users WHERE id=? AND role='student'", [sid])
  if (!student) return res.status(404).json({ error: 'Student account not found' })
  const { status } = req.body || {}
  const nextStatus = ['active', 'suspended'].includes(status) ? status : student.status
  run('UPDATE users SET status=? WHERE id=?', [nextStatus, sid])
  save()
  res.json({ success: true, status: nextStatus })
})

// ==================================================
// CALENDAR EVENTS API (Persistent SQLite LMS Calendar)
// ==================================================

const CALENDAR_EVENT_TYPES = [
  'Assignment Deadline',
  'Quiz',
  'Practical Lab',
  'Workshop',
  'Lesson',
  'Study Reminder',
  'General Event'
]

const normalizeEventDateTime = raw => {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim().replace(' ', 'T')
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?$/)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null
  }
  const dt = new Date(Date.UTC(year, month - 1, day, hour, minute))
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() + 1 !== month ||
    dt.getUTCDate() !== day ||
    dt.getUTCHours() !== hour ||
    dt.getUTCMinutes() !== minute
  ) {
    return null
  }
  return `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}`
}

const normalizeDateBoundary = (raw, isEnd = false) => {
  if (typeof raw !== 'string' || !raw.trim()) return null
  const trimmed = raw.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return normalizeEventDateTime(`${trimmed}T${isEnd ? '23:59' : '00:00'}`)
  }
  return normalizeEventDateTime(trimmed)
}

const canManageCalendarEvent = (user, row) => {
  if (!user || !row) return false
  if (Number(row.user_id) === Number(user.id)) return true
  if (user.role === 'admin' && Number(row.is_course_wide) === 1) return true
  return false
}

const canViewCalendarEvent = (user, row) => {
  if (!user || !row) return false
  if (Number(row.user_id) === Number(user.id)) return true
  if (Number(row.is_course_wide) === 1) {
    if (user.role === 'admin') return true
    if (!row.course_id) return true
    return !!one('SELECT id FROM enrollments WHERE user_id=? AND course_id=?', [user.id, row.course_id])
  }
  return false
}

const formatCalendarEvent = (row, user) => ({
  id: row.id,
  title: row.title,
  description: row.description || '',
  eventType: row.event_type,
  startTime: row.start_time,
  endTime: row.end_time,
  courseId: row.course_id ? Number(row.course_id) : null,
  quizId: row.quiz_id ? Number(row.quiz_id) : null,
  courseTitle: row.courseTitle || null,
  courseCategory: row.courseCategory || null,
  userId: Number(row.user_id),
  creatorName: row.creatorName || '',
  creatorRole: row.creatorRole || 'student',
  isCourseWide: Number(row.is_course_wide) === 1,
  canManage: canManageCalendarEvent(user, row),
  createdAt: row.created_at,
  updatedAt: row.updated_at
})

const selectCalendarEventById = eventId =>
  one(
    `SELECT ce.*, c.title AS courseTitle, c.category AS courseCategory, u.name AS creatorName, u.role AS creatorRole
     FROM calendar_events ce
     LEFT JOIN courses c ON c.id = ce.course_id
     LEFT JOIN users u ON u.id = ce.user_id
     WHERE ce.id = ?`,
    [eventId]
  )

const validateCalendarPayload = (body, user) => {
  const { title, description, eventType, startTime, endTime, courseId, isCourseWide } = body || {}
  const cleanTitle = String(title || '').trim()
  if (cleanTitle.length < 2) {
    return { error: 'Event title is required (at least 2 characters).' }
  }
  if (cleanTitle.length > 160) {
    return { error: 'Event title must be 160 characters or fewer.' }
  }

  const cleanType = CALENDAR_EVENT_TYPES.includes(eventType) ? eventType : null
  if (!cleanType) {
    return { error: `Event type must be one of: ${CALENDAR_EVENT_TYPES.join(', ')}.` }
  }

  const normalizedStart = normalizeEventDateTime(startTime)
  const normalizedEnd = normalizeEventDateTime(endTime)
  if (!normalizedStart) {
    return { error: 'A valid start date and time are required.' }
  }
  if (!normalizedEnd) {
    return { error: 'A valid end date and time are required.' }
  }
  if (normalizedEnd <= normalizedStart) {
    return { error: 'End time must be after start time.' }
  }

  const cleanDescription = String(description || '').trim().slice(0, 2000)

  let parsedCourseId = null
  if (courseId !== undefined && courseId !== null && courseId !== '' && courseId !== 'none') {
    const cid = Number(courseId)
    if (!Number.isInteger(cid) || cid <= 0) {
      return { error: 'Selected course is invalid.' }
    }
    const courseRow = one(
      user.role === 'admin'
        ? 'SELECT id FROM courses WHERE id=?'
        : "SELECT id FROM courses WHERE id=? AND status='Published'",
      [cid]
    )
    if (!courseRow) {
      return { error: 'Selected course was not found.' }
    }
    parsedCourseId = cid
  }

  const courseWideFlag = user.role === 'admin' && Boolean(isCourseWide) ? 1 : 0

  return {
    data: {
      title: cleanTitle,
      description: cleanDescription,
      eventType: cleanType,
      startTime: normalizedStart,
      endTime: normalizedEnd,
      courseId: parsedCourseId,
      isCourseWide: courseWideFlag
    }
  }
}

app.get('/api/calendar/events', auth, (req, res) => {
  const { start, end, type, courseId, q } = req.query || {}
  const conditions = []
  const params = []

  if (req.user.role === 'admin') {
    conditions.push('(ce.user_id = ? OR ce.is_course_wide = 1)')
    params.push(req.user.id)
  } else {
    conditions.push(
      `(ce.user_id = ? OR (ce.is_course_wide = 1 AND (ce.course_id IS NULL OR ce.course_id IN (SELECT course_id FROM enrollments WHERE user_id = ?))))`
    )
    params.push(req.user.id, req.user.id)
  }

  if (start) {
    const startBound = normalizeDateBoundary(String(start), false)
    if (startBound) {
      conditions.push('ce.end_time >= ?')
      params.push(startBound)
    }
  }
  if (end) {
    const endBound = normalizeDateBoundary(String(end), true)
    if (endBound) {
      conditions.push('ce.start_time <= ?')
      params.push(endBound)
    }
  }
  if (type && CALENDAR_EVENT_TYPES.includes(String(type))) {
    conditions.push('ce.event_type = ?')
    params.push(String(type))
  }
  if (courseId !== undefined && String(courseId).trim() !== '' && String(courseId) !== 'all') {
    if (String(courseId) === 'general' || String(courseId) === 'none') {
      conditions.push('ce.course_id IS NULL')
    } else {
      const cid = Number(courseId)
      if (Number.isInteger(cid) && cid > 0) {
        conditions.push('ce.course_id = ?')
        params.push(cid)
      }
    }
  }
  if (q && String(q).trim()) {
    const term = `%${String(q).trim().toLowerCase()}%`
    conditions.push(
      `(lower(ce.title) LIKE ? OR lower(ce.description) LIKE ? OR lower(ce.event_type) LIKE ? OR lower(COALESCE(c.title, '')) LIKE ?)`
    )
    params.push(term, term, term, term)
  }

  const rows = all(
    `SELECT ce.*, c.title AS courseTitle, c.category AS courseCategory, u.name AS creatorName, u.role AS creatorRole
     FROM calendar_events ce
     LEFT JOIN courses c ON c.id = ce.course_id
     LEFT JOIN users u ON u.id = ce.user_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY ce.start_time ASC, ce.id ASC`,
    params
  )

  res.json(rows.map(row => formatCalendarEvent(row, req.user)))
})

app.get('/api/calendar/events/:id', auth, (req, res) => {
  const eid = Number(req.params.id)
  if (!Number.isInteger(eid) || eid <= 0) return res.status(400).json({ error: 'Invalid event ID' })
  const row = selectCalendarEventById(eid)
  if (!row) return res.status(404).json({ error: 'Calendar event not found' })
  if (!canViewCalendarEvent(req.user, row)) {
    return res.status(403).json({ error: 'You do not have permission to view this event' })
  }
  res.json(formatCalendarEvent(row, req.user))
})

app.post('/api/calendar/events', auth, (req, res) => {
  const validated = validateCalendarPayload(req.body, req.user)
  if (validated.error) return res.status(400).json({ error: validated.error })
  const d = validated.data

  run(
    `INSERT INTO calendar_events(title, description, event_type, start_time, end_time, course_id, user_id, is_course_wide, created_at, updated_at)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [d.title, d.description, d.eventType, d.startTime, d.endTime, d.courseId, req.user.id, d.isCourseWide]
  )
  const newId = id()
  save()

  const created = selectCalendarEventById(newId)
  res.status(201).json(formatCalendarEvent(created, req.user))
})

app.put('/api/calendar/events/:id', auth, (req, res) => {
  const eid = Number(req.params.id)
  if (!Number.isInteger(eid) || eid <= 0) return res.status(400).json({ error: 'Invalid event ID' })
  const existing = selectCalendarEventById(eid)
  if (!existing) return res.status(404).json({ error: 'Calendar event not found' })
  if (!canManageCalendarEvent(req.user, existing)) {
    return res.status(403).json({ error: 'You are not authorized to edit this event' })
  }

  const validated = validateCalendarPayload(req.body, req.user)
  if (validated.error) return res.status(400).json({ error: validated.error })
  const d = validated.data

  run(
    `UPDATE calendar_events
     SET title=?, description=?, event_type=?, start_time=?, end_time=?, course_id=?, is_course_wide=?, updated_at=CURRENT_TIMESTAMP
     WHERE id=?`,
    [d.title, d.description, d.eventType, d.startTime, d.endTime, d.courseId, d.isCourseWide, eid]
  )
  save()

  const updated = selectCalendarEventById(eid)
  res.json(formatCalendarEvent(updated, req.user))
})

app.delete('/api/calendar/events/:id', auth, (req, res) => {
  const eid = Number(req.params.id)
  if (!Number.isInteger(eid) || eid <= 0) return res.status(400).json({ error: 'Invalid event ID' })
  const existing = selectCalendarEventById(eid)
  if (!existing) return res.status(404).json({ error: 'Calendar event not found' })
  if (!canManageCalendarEvent(req.user, existing)) {
    return res.status(403).json({ error: 'You are not authorized to delete this event' })
  }

  run('DELETE FROM calendar_events WHERE id=?', [eid])
  save()
  res.json({ success: true, id: eid })
})

registerQuizAndNotificationRoutes(app, {
  run,
  all,
  one,
  id,
  save,
  auth,
  admin,
  parseJsonSafe,
  normalizeEventDateTime
})

app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: 'An unexpected server error occurred' })
})

const SQL = await initSqlJs()
db = fs.existsSync(dbPath) ? new SQL.Database(new Uint8Array(fs.readFileSync(dbPath))) : new SQL.Database()
await seed()
app.listen(PORT, () => console.log(`AccessEase API running at http://localhost:${PORT}`))
