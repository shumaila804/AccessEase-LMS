import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readFile, writeFile, rm, rmdir } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import jwt from 'jsonwebtoken'
import initSqlJs from 'sql.js'

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

async function createTestServer() {
  const dir = await mkdtemp(path.join(tmpdir(), 'accessease-students-'))
  const dbPath = path.join(dir, 'test.sqlite')
  const secret = randomBytes(32).toString('hex')
  const listener = createServer()
  await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve))
  const port = listener.address().port
  await new Promise(resolve => listener.close(resolve))
  const base = `http://127.0.0.1:${port}`
  let child

  const start = async () => {
    child = spawn(process.execPath, [path.join(serverDir, 'index.js')], {
      cwd: serverDir,
      env: { ...process.env, PORT: String(port), DB_PATH: dbPath, JWT_SECRET: secret, SEED_DEMO_DASHBOARD: '0' },
      stdio: 'ignore'
    })
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null) throw new Error('Test server exited before becoming ready')
      try {
        if ((await fetch(`${base}/api/health`)).ok) return
      } catch {
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    }
    throw new Error('Test server did not become ready')
  }
  const stop = async () => {
    if (child && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit')
      child.kill()
      await exited
    }
  }
  const request = async (route, { token, method = 'GET', body, expectedStatus } = {}) => {
    const response = await fetch(base + route, {
      method,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    })
    const data = await response.json()
    if (expectedStatus !== undefined) assert.equal(response.status, expectedStatus, `${method} ${route}: ${JSON.stringify(data)}`)
    else assert.ok(response.ok, `${method} ${route}: ${response.status} ${JSON.stringify(data)}`)
    return data
  }
  const cleanup = async () => {
    await stop()
    await rm(dbPath, { force: true })
    await rmdir(dir)
  }
  return { base, dbPath, secret, start, stop, request, cleanup }
}

test('workshops can be saved, filtered, and remain private', async () => {
  const server = await createTestServer()
  try {
    await server.start()
    const learner = await server.request('/api/auth/register', {
      method: 'POST', body: { fullName: 'Calendar Learner', email: 'calendar@example.test', password: 'StrongPass123!' }
    })
    const other = await server.request('/api/auth/register', {
      method: 'POST', body: { fullName: 'Other Learner', email: 'other-calendar@example.test', password: 'StrongPass123!' }
    })
    const workshop = await server.request('/api/calendar/events', {
      token: learner.token, method: 'POST',
      body: { title: 'Live workshop', eventType: 'Workshop', startTime: '2027-01-15T10:00', endTime: '2027-01-15T11:00' }
    })
    await server.request('/api/calendar/events', {
      token: learner.token, method: 'POST',
      body: { title: 'Quiz review', eventType: 'Quiz', startTime: '2027-01-16T10:00', endTime: '2027-01-16T11:00' }
    })
    assert.deepEqual((await server.request('/api/calendar/events?type=Workshop', { token: learner.token })).map(event => event.id), [workshop.id])
    assert.deepEqual(await server.request('/api/calendar/events?type=Workshop', { token: other.token }), [])
    await server.stop()
    await server.start()
    assert.equal((await server.request(`/api/calendar/events/${workshop.id}`, { token: learner.token })).eventType, 'Workshop')
  } finally {
    await server.cleanup()
  }
})

test('registered students drive dashboard metrics, activity and attention', async () => {
  const server = await createTestServer()
  const SQL = await initSqlJs()
  try {
    await server.start()
    const admin = jwt.sign({ id: 2 }, server.secret)
    const adminRequest = route => server.request(route, { token: admin })
    const empty = await adminRequest('/api/admin/dashboard')
    assert.equal(empty.stats.activeStudents, 0)
    assert.equal(empty.stats.enrollments, 0)
    assert.deepEqual(empty.needsAttention, [])
    assert.deepEqual(empty.recentActivity, [])
    assert.deepEqual(await adminRequest('/api/admin/students'), [])
    assert.ok((await adminRequest('/api/admin/courses')).every(course => course.studentCount === 0))
    assert.deepEqual((await adminRequest('/api/admin/reports?type=activity-log&range=all')).rows, [])

    const register = (fullName, email) => server.request('/api/auth/register', {
      method: 'POST', body: { fullName, email, password: 'StrongPass123!', role: 'admin' }
    })

    const ali = await register('  Ali Raza  ', 'ali@example.test')
    const daria = await register('Daria Khan', 'daria@example.test')
    assert.equal(ali.user.name, 'Ali Raza')
    assert.equal(ali.user.role, 'student')
    assert.ok(ali.user.createdAt)
    assert.ok(ali.user.lastActive)
    assert.deepEqual((await server.request('/api/auth/me', { token: ali.token })).user, {
      id: ali.user.id, name: 'Ali Raza', email: 'ali@example.test', role: 'student'
    })
    assert.equal((await adminRequest('/api/auth/me')).user.role, 'admin')
    const login = await server.request('/api/auth/login', {
      method: 'POST', body: { email: 'ali@example.test', password: 'StrongPass123!' }
    })
    assert.equal(login.user.role, 'student')
    assert.equal(login.user.name, 'Ali Raza')
    assert.equal((await adminRequest('/api/admin/dashboard')).stats.activeStudents, 2)
    assert.deepEqual((await adminRequest('/api/admin/dashboard')).needsAttention, [])

    const courses = await server.request('/api/courses', { token: ali.token })
    const courseId = courses[0].id
    await server.request(`/api/courses/${courseId}/enroll`, { token: ali.token, method: 'POST' })
    const course = await server.request(`/api/courses/${courseId}`, { token: ali.token })
    assert.ok(course.lessons.length > 10)
    await server.request(`/api/lessons/${course.lessons[0].id}/complete`, { token: ali.token, method: 'POST' })
    const dashboard = await adminRequest('/api/admin/dashboard')
    assert.ok(dashboard.recentActivity.some(event => event.name === 'Ali Raza' && event.kind === 'enrolled'))
    assert.ok(dashboard.recentActivity.some(event => event.name === 'Ali Raza' && event.kind === 'completed'))
    assert.ok(dashboard.recentActivity.every(event => event.name !== 'Demo Student'))
    const student = (await adminRequest('/api/admin/students')).find(row => row.id === ali.user.id)
    assert.equal(student.email, 'ali@example.test')
    assert.equal(student.progress, Math.round(100 / course.lessons.length))
    assert.equal(student.completed, 1)

    await server.stop()
    const db = new SQL.Database(await readFile(server.dbPath))
    db.run("UPDATE users SET last_active_at=datetime('now','-8 days') WHERE id=?", [daria.user.id])
    db.run("UPDATE enrollments SET enrolled_at=datetime('now','-25 days') WHERE user_id=?", [ali.user.id])
    await writeFile(server.dbPath, Buffer.from(db.export()))
    db.close()
    await server.start()

    const attention = (await adminRequest('/api/admin/dashboard')).needsAttention
    assert.deepEqual(attention.map(({ name, reason, progress }) => ({ name, reason, progress })), [
      { name: 'Ali Raza', reason: 'Under 10% progress after 3 weeks', progress: student.progress },
      { name: 'Daria Khan', reason: 'Inactive for 7+ days', progress: 0 }
    ])
    const before = (await adminRequest('/api/admin/students')).find(row => row.id === daria.user.id).lastActive
    await server.request('/api/courses', { token: daria.token })
    const afterRequest = (await adminRequest('/api/admin/students')).find(row => row.id === daria.user.id).lastActive
    assert.ok(afterRequest > before)
    assert.ok(!(await adminRequest('/api/admin/dashboard')).needsAttention.some(row => row.id === daria.user.id))

    await server.stop()
    const dbBeforeLogin = new SQL.Database(await readFile(server.dbPath))
    dbBeforeLogin.run("UPDATE users SET last_active_at=datetime('now','-8 days') WHERE id=?", [daria.user.id])
    await writeFile(server.dbPath, Buffer.from(dbBeforeLogin.export()))
    dbBeforeLogin.close()
    await server.start()
    await server.request('/api/auth/login', {
      method: 'POST', body: { email: 'daria@example.test', password: 'StrongPass123!' }
    })
    const after = (await adminRequest('/api/admin/students')).find(row => row.id === daria.user.id).lastActive
    assert.ok(after > before)
    assert.ok(!(await adminRequest('/api/admin/dashboard')).needsAttention.some(row => row.id === daria.user.id))

    await server.request(`/api/admin/students/${ali.user.id}`, {
      token: admin, method: 'PUT', body: { status: 'suspended' }
    })
    assert.equal((await adminRequest('/api/admin/dashboard')).stats.activeStudents, 1)
    assert.equal((await adminRequest('/api/admin/students')).length, 2)
  } finally {
    await server.cleanup()
  }
})

test('legacy demo accounts are isolated without removing real accounts', async () => {
  const server = await createTestServer()
  const SQL = await initSqlJs()
  try {
    const db = new SQL.Database()
    db.run(`CREATE TABLE users(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,role TEXT NOT NULL,status TEXT DEFAULT 'active',created_at TEXT DEFAULT CURRENT_TIMESTAMP)`)
    db.run("INSERT INTO users(id,name,email,password_hash,role) VALUES(1,'Demo Student','student@accessease.demo','x','Student')")
    db.run("INSERT INTO users(id,name,email,password_hash,role) VALUES(2,'Admin','admin@example.test','x','Administrator')")
    db.run("INSERT INTO users(id,name,email,password_hash,role) VALUES(3,'Demo Student','real@example.test','x','Student')")
    db.run("INSERT INTO users(id,name,email,password_hash,role) VALUES(4,'Real Learner','dashboard-demo-1@accessease.demo','x','Student')")
    await writeFile(server.dbPath, Buffer.from(db.export()))
    db.close()
    await server.start()
    const token = jwt.sign({ id: 2 }, server.secret)
    const students = await server.request('/api/admin/students', { token })
    assert.deepEqual(students.map(student => student.email).sort(), ['dashboard-demo-1@accessease.demo', 'real@example.test'])
    assert.ok(students.every(student => student.lastActive))
    assert.equal((await server.request('/api/admin/dashboard', { token })).stats.activeStudents, 2)
    assert.equal((await server.request('/api/auth/me', { token })).user.role, 'admin')
    assert.equal((await server.request('/api/auth/me', { token: jwt.sign({ id: 3 }, server.secret) })).user.role, 'student')
    const migrated = new SQL.Database(await readFile(server.dbPath))
    assert.deepEqual(migrated.exec('SELECT DISTINCT role FROM users ORDER BY role')[0].values, [['admin'], ['student']])
    migrated.close()
  } finally {
    await server.cleanup()
  }
})

test('certificate rules, review, issuance and revocation use real course data', async () => {
  const server = await createTestServer()
  const SQL = await initSqlJs()
  try {
    await server.start()
    const admin = jwt.sign({ id: 2 }, server.secret)
    const learner = await server.request('/api/auth/register', {
      method: 'POST', body: { fullName: 'Ali Raza', email: 'ali-cert@example.test', password: 'StrongPass123!' }
    })
    const other = await server.request('/api/auth/register', {
      method: 'POST', body: { fullName: '<img src=x onerror=alert(1)>', email: 'other-cert@example.test', password: 'StrongPass123!' }
    })
    const initialInsights = await server.request('/api/student/dashboard-insights', { token: learner.token })
    assert.equal(initialInsights.weekly.length, 7)
    assert.ok(initialInsights.weekly.every(day => day.completed === 0))
    assert.deepEqual(initialInsights.achievements, [])
    assert.deepEqual(await server.request('/api/student/certificates', { token: learner.token }), [])
    await server.request('/api/student/certificates', { token: admin, expectedStatus: 403 })
    const course = (await server.request('/api/courses', { token: learner.token }))[0]
    await server.request(`/api/courses/${course.id}/enroll`, { token: learner.token, method: 'POST' })
    const list = () => server.request('/api/admin/certificates', { token: admin })
    const entry = async () => (await list()).entries.find(item => item.userId === learner.user.id && item.courseId === course.id)
    const issuePath = `/api/admin/certificates/issue/${course.id}/${learner.user.id}`
    assert.equal((await entry()).status, 'Pending Review')
    assert.deepEqual((await list()).entries.map(item => item.studentName), ['Ali Raza'])
    await server.request(issuePath, { token: learner.token, method: 'POST', expectedStatus: 403 })
    await server.request(issuePath, { token: admin, method: 'POST', expectedStatus: 409 })

    const lessons = (await server.request(`/api/courses/${course.id}`, { token: learner.token })).lessons
    for (const lesson of lessons.slice(0, -1)) {
      await server.request(`/api/lessons/${lesson.id}/complete`, { token: learner.token, method: 'POST' })
    }
    assert.ok((await entry()).completion < 100)
    assert.equal((await entry()).status, 'Pending Review')
    await server.request(`/api/lessons/${lessons[lessons.length - 1].id}/complete`, { token: learner.token, method: 'POST' })
    assert.equal((await entry()).completion, 100)
    assert.equal((await entry()).status, 'Eligible')
    const insights = await server.request('/api/student/dashboard-insights', { token: learner.token })
    assert.equal(insights.weekly.reduce((sum, day) => sum + day.completed, 0), lessons.length)
    assert.ok(insights.achievements.some(item => item.title.startsWith('Completed ')))
    assert.ok((await server.request('/api/student/dashboard-insights', { token: other.token })).weekly.every(day => day.completed === 0))

    await server.request(`/api/admin/certificates/rules/${course.id}`, {
      token: admin, method: 'PUT', body: { minCompletion: 100, minQuizScore: 80, requireReview: true }
    })
    assert.match((await entry()).reasons.join(' '), /No published quiz/)
    await server.request(`/api/admin/certificates/rules/${course.id}`, {
      token: admin, method: 'PUT', body: { minCompletion: 101, minQuizScore: null, requireReview: false }, expectedStatus: 400
    })
    await server.stop()
    const db = new SQL.Database(await readFile(server.dbPath))
    db.run("INSERT INTO quizzes(course_id,title,status) VALUES(?,'Assessment 1','Published')", [course.id])
    const quizOne = db.exec('SELECT last_insert_rowid() AS id')[0].values[0][0]
    db.run("INSERT INTO quizzes(course_id,title,status) VALUES(?,'Assessment 2','Published')", [course.id])
    const quizTwo = db.exec('SELECT last_insert_rowid() AS id')[0].values[0][0]
    db.run("INSERT INTO quiz_attempts(quiz_id,user_id,status,started_at,percentage) VALUES(?,?,'graded',CURRENT_TIMESTAMP,90)", [quizOne, learner.user.id])
    db.run("INSERT INTO quiz_attempts(quiz_id,user_id,status,started_at,percentage) VALUES(?,?,'pending_review',CURRENT_TIMESTAMP,100)", [quizTwo, learner.user.id])
    await writeFile(server.dbPath, Buffer.from(db.export()))
    db.close()
    await server.start()
    assert.match((await entry()).reasons.join(' '), /graded attempt.*every published quiz/)
    await server.request(issuePath, { token: admin, method: 'POST', expectedStatus: 409 })

    await server.stop()
    const graded = new SQL.Database(await readFile(server.dbPath))
    graded.run("UPDATE quiz_attempts SET status='graded',percentage=79 WHERE quiz_id=?", [quizTwo])
    await writeFile(server.dbPath, Buffer.from(graded.export()))
    graded.close()
    await server.start()
    assert.equal((await entry()).quizScore, 79)
    assert.match((await entry()).reasons.join(' '), /Quiz score below 80%/)
    await server.request(issuePath, { token: admin, method: 'POST', expectedStatus: 409 })
    await server.stop()
    const passed = new SQL.Database(await readFile(server.dbPath))
    passed.run("UPDATE quiz_attempts SET percentage=85 WHERE quiz_id=?", [quizTwo])
    await writeFile(server.dbPath, Buffer.from(passed.export()))
    passed.close()
    await server.start()
    assert.equal((await entry()).quizScore, 85)
    assert.match((await entry()).reasons.join(' '), /verification required/)
    await server.request(`/api/admin/certificates/review/${course.id}/${learner.user.id}`, {
      token: admin, method: 'PUT', body: { verified: true }
    })
    assert.equal((await entry()).status, 'Eligible')
    const issued = (await server.request(issuePath, { token: admin, method: 'POST', expectedStatus: 201 })).issuance
    assert.equal(issued.studentName, 'Ali Raza')
    assert.equal((await entry()).status, 'Issued')
    assert.deepEqual((await server.request('/api/student/certificates', { token: learner.token })).map(item => item.id), [issued.id])
    assert.deepEqual(await server.request('/api/student/certificates', { token: other.token }), [])
    assert.equal((await server.request(`/api/student/certificates/${issued.id}/verify`, { token: learner.token })).status, 'issued')
    await server.request(`/api/student/certificates/${issued.id}/verify`, { token: other.token, expectedStatus: 404 })
    await server.request(`/api/student/certificates/${issued.id}/download`, { token: other.token, expectedStatus: 404 })
    assert.ok((await server.request('/api/student/dashboard-insights', { token: learner.token })).achievements.some(item => item.title === 'Certificate issued'))
    assert.equal((await server.request('/api/admin/certificates/summary', { token: admin })).issued, 1)
    await server.stop()
    await server.start()
    assert.equal((await entry()).status, 'Issued')
    await server.request(issuePath, { token: admin, method: 'POST', expectedStatus: 409 })
    await server.request(`/api/admin/certificates/${issued.id}/revoke`, { token: admin, method: 'POST' })
    await server.request(`/api/admin/certificates/${issued.id}/revoke`, { token: admin, method: 'POST', expectedStatus: 409 })
    assert.equal((await server.request(`/api/student/certificates/${issued.id}/verify`, { token: learner.token })).status, 'revoked')
    await server.request(`/api/student/certificates/${issued.id}/download`, { token: learner.token, expectedStatus: 410 })
    assert.deepEqual(await server.request('/api/student/certificates', { token: learner.token }), [])
    assert.equal((await entry()).status, 'Eligible')
    assert.ok((await list()).history.find(item => item.id === issued.id).revokedAt)
    const reissued = (await server.request(issuePath, { token: admin, method: 'POST' })).issuance
    assert.notEqual(reissued.reference, issued.reference)
    assert.equal((await list()).history.length, 2)
    await server.request(`/api/courses/${course.id}/enroll`, { token: other.token, method: 'POST' })
    await server.request(`/api/admin/certificates/rules/${course.id}`, {
      token: admin, method: 'PUT', body: { minCompletion: 0, minQuizScore: null, requireReview: false }
    })
    const otherCert = (await server.request(`/api/admin/certificates/issue/${course.id}/${other.user.id}`, { token: admin, method: 'POST' })).issuance
    const download = await fetch(`${server.base}/api/student/certificates/${otherCert.id}/download`, {
      headers: { authorization: `Bearer ${other.token}` }
    })
    assert.equal(download.status, 200)
    assert.match(download.headers.get('content-disposition'), /attachment/)
    assert.match(download.headers.get('content-security-policy'), /default-src 'none'/)
    const html = await download.text()
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/)
    assert.doesNotMatch(html, /<img src=x/)
  } finally {
    await server.cleanup()
  }
})
