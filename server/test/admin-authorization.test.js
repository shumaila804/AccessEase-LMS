import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readFile, rm, rmdir } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import jwt from 'jsonwebtoken'
import { getYoutubeEmbedUrl } from '../../client/src/youtube.js'

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

test('YouTube links produce only privacy-enhanced embed URLs', () => {
  for (const url of [
    'https://www.youtube.com/watch?v=SBcDGb9l6yo',
    'https://youtu.be/SBcDGb9l6yo',
    'https://www.youtube-nocookie.com/embed/SBcDGb9l6yo'
  ]) {
    assert.equal(getYoutubeEmbedUrl(url), 'https://www.youtube-nocookie.com/embed/SBcDGb9l6yo')
  }
  for (const url of ['https://youtube.com.evil.example/watch?v=SBcDGb9l6yo', 'https://user@youtube.com/watch?v=SBcDGb9l6yo', 'http://youtu.be/SBcDGb9l6yo', 'https://youtu.be/short']) {
    assert.equal(getYoutubeEmbedUrl(url), null)
  }
})

test('admin endpoints enforce the current database role', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'accessease-auth-test-'))
  const dbPath = path.join(dir, 'test.sqlite')
  const secret = randomBytes(32).toString('hex')
  const listener = createServer()
  await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve))
  const port = listener.address().port
  await new Promise(resolve => listener.close(resolve))
  const child = spawn(process.execPath, [path.join(serverDir, 'index.js')], {
    cwd: serverDir,
    env: { ...process.env, PORT: String(port), DB_PATH: dbPath, JWT_SECRET: secret, SEED_DEMO_DASHBOARD: '1' },
    stdio: 'ignore'
  })
  const base = `http://127.0.0.1:${port}`
  try {
    let ready = false
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null) throw new Error('Test server exited before becoming ready')
      try {
        const response = await fetch(`${base}/api/admin/courses`)
        if (response.status === 401) { ready = true; break }
      } catch {
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    }
    assert.ok(ready, 'test server became ready')

    const studentToken = jwt.sign({ id: 1, role: 'admin' }, secret)
    const adminToken = jwt.sign({ id: 2, role: 'student' }, secret)
    const session = await fetch(`${base}/api/auth/me`, { headers: { authorization: `Bearer ${studentToken}` } })
    assert.equal((await session.json()).user.role, 'student')
    const adminSession = await fetch(`${base}/api/auth/me`, { headers: { authorization: `Bearer ${adminToken}` } })
    assert.equal((await adminSession.json()).user.role, 'admin')
    const expiredToken = jwt.sign({ id: 1 }, secret, { expiresIn: -1 })
    assert.equal((await fetch(`${base}/api/auth/me`, { headers: { authorization: `Bearer ${expiredToken}` } })).status, 401)
    assert.equal((await fetch(`${base}/api/auth/me`)).status, 401)
    const sources = await Promise.all(['index.js', 'quizRoutes.js', 'certificateRoutes.js'].map(file => readFile(path.join(serverDir, file), 'utf8')))
    const routes = [...sources.join('\n').matchAll(/app\.(get|post|put|patch|delete)\('([^']*\/api\/admin\/[^']+)'/g)]
    assert.ok(routes.length > 0, 'admin routes were found')
    for (const [, method, route] of routes) {
      const response = await fetch(base + route.replace(/:\w+/g, '1'), {
        method: method.toUpperCase(),
        headers: { authorization: `Bearer ${studentToken}`, 'content-type': 'application/json' },
        ...(method === 'get' || method === 'delete' ? {} : { body: '{}' })
      })
      assert.equal(response.status, 403, `${method.toUpperCase()} ${route}`)
    }
    for (const route of ['/api/admin/courses', '/api/admin/students', '/api/admin/quizzes', '/api/admin/dashboard']) {
      const response = await fetch(base + route, { headers: { authorization: `Bearer ${adminToken}` } })
      assert.equal(response.status, 200, route)
      if (route === '/api/admin/dashboard') {
        const dashboard = await response.json()
        assert.ok(dashboard.recentActivity.length <= 5)
        assert.ok(dashboard.recentActivity.every(item => item.userId && item.courseId && item.count >= 1))
        assert.equal(dashboard.stats.activeStudents, 10)
        assert.equal(dashboard.stats.modules, 30)
        assert.ok(dashboard.needsAttention.length >= 3)
        assert.ok(dashboard.accessibility.every(item => item.percentage > 0))
        assert.equal(typeof dashboard.trendValues.enrollmentChange, 'number')
      }
    }

    const lessonRequest = (url, method, body) => fetch(base + url, {
      method,
      headers: { authorization: `Bearer ${adminToken}`, 'content-type': 'application/json' },
      body: JSON.stringify(body)
    })
    const newLesson = { title: 'Video test', content: 'Lesson text', video_url: 'https://youtu.be/SBcDGb9l6yo' }
    const created = await lessonRequest('/api/admin/courses/1/lessons', 'POST', newLesson)
    assert.equal(created.status, 201)
    const lessonId = (await created.json()).id
    for (const videoUrl of ['https://youtube.com.evil.example/watch?v=SBcDGb9l6yo', 'javascript:alert(1)', 'http://youtube.com/watch?v=SBcDGb9l6yo', 'https://youtu.be/short', 42]) {
      assert.equal((await lessonRequest('/api/admin/courses/1/lessons', 'POST', { ...newLesson, video_url: videoUrl })).status, 400)
      assert.equal((await lessonRequest(`/api/admin/lessons/${lessonId}`, 'PUT', { video_url: videoUrl })).status, 400)
    }
    assert.equal((await lessonRequest(`/api/admin/lessons/${lessonId}`, 'PUT', { video_url: '' })).status, 200)
    assert.equal((await lessonRequest(`/api/admin/lessons/${lessonId}`, 'PUT', { video_url: 'https://www.youtube-nocookie.com/embed/SBcDGb9l6yo' })).status, 200)

    for (const type of ['student-progress', 'course-performance', 'accessibility-usage', 'activity-log']) {
      const response = await fetch(`${base}/api/admin/reports?type=${type}&range=all`, {
        headers: { authorization: `Bearer ${adminToken}` }
      })
      assert.equal(response.status, 200, type)
      const report = await response.json()
      assert.equal(report.type, type)
      assert.ok(Array.isArray(report.summary))
      assert.ok(Array.isArray(report.rows))
      assert.doesNotMatch(JSON.stringify(report), /password|password_hash|fontScale|theme/)
    }

    const accessibilityResponse = await fetch(`${base}/api/admin/reports?type=accessibility-usage&range=all`, {
      headers: { authorization: `Bearer ${adminToken}` }
    })
    const accessibilityReport = await accessibilityResponse.json()
    assert.ok(accessibilityReport.rows.every(row =>
      Object.keys(row).sort().join(',') === 'feature,percentage,users'
    ))

    const csvResponse = await fetch(`${base}/api/admin/reports/export?format=csv&type=student-progress&range=all`, {
      headers: { authorization: `Bearer ${adminToken}` }
    })
    assert.equal(csvResponse.status, 200)
    assert.match(csvResponse.headers.get('content-type'), /text\/csv/)
    assert.match(await csvResponse.text(), /"Student","Email","Course"/)
  } finally {
    if (child.exitCode === null) {
      const exited = once(child, 'exit')
      child.kill()
      await exited
    }
    await rm(dbPath, { force: true })
    await rmdir(dir)
  }
})
