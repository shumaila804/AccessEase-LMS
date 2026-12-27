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

test('duplicate copies course content into a draft without learner data', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'accessease-copy-test-'))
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
      env: { ...process.env, PORT: String(port), DB_PATH: dbPath, JWT_SECRET: secret },
      stdio: 'ignore'
    })
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null) throw new Error('Test server exited before becoming ready')
      try {
        if ((await fetch(`${base}/api/admin/courses`)).status === 401) return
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
  const SQL = await initSqlJs()
  const rows = (db, query, params = []) => db.exec(query, params).flatMap(result =>
    result.values.map(values => Object.fromEntries(result.columns.map((column, i) => [column, values[i]])))
  )

  try {
    await start()
    await stop()
    let db = new SQL.Database(await readFile(dbPath))
    db.run(`INSERT INTO quizzes(course_id,title,status,description,created_by) VALUES(1,'Assessment','Published','Details',2)`)
    const quizId = rows(db, 'SELECT last_insert_rowid() AS id')[0].id
    db.run(`INSERT INTO quiz_questions(quiz_id,question_text,explanation,position) VALUES(?,'Question','Explanation',1)`, [quizId])
    const questionId = rows(db, 'SELECT last_insert_rowid() AS id')[0].id
    db.run(`INSERT INTO quiz_options(question_id,option_text,is_correct,position) VALUES(?,'Correct',1,1),(?,'Wrong',0,2)`, [questionId, questionId])
    db.run(`INSERT INTO quiz_attempts(quiz_id,user_id,started_at) VALUES(?,1,'2026-01-01')`, [quizId])
    await writeFile(dbPath, Buffer.from(db.export()))
    db.close()

    await start()
    const session = await fetch(`${base}/api/auth/me`, {
      headers: { authorization: `Bearer ${jwt.sign({ id: 2 }, secret)}` }
    })
    assert.equal((await session.json()).user.role, 'admin')
    const request = (courseId, userId) => fetch(`${base}/api/admin/courses/${courseId}/duplicate`, {
      method: 'POST',
      headers: { authorization: `Bearer ${jwt.sign({ id: userId }, secret)}` }
    })
    assert.equal((await request(1, 1)).status, 403)
    assert.equal((await request(999999, 2)).status, 404)
    const response = await request(1, 2)
    assert.equal(response.status, 201)
    const copyId = (await response.json()).id
    await stop()

    db = new SQL.Database(await readFile(dbPath))
    const course = rows(db, 'SELECT title,status FROM courses WHERE id=?', [copyId])[0]
    assert.equal(course.status, 'Draft')
    assert.match(course.title, / \(copy\)$/)
    for (const [table, columns] of [
      ['lessons', 'title,content,duration,position,module_number,module_title,video_title,video_channel,video_url,status'],
      ['assignments', 'title,problem,objectives,instructions,deliverables,position']
    ]) {
      assert.deepEqual(rows(db, `SELECT ${columns} FROM ${table} WHERE course_id=? ORDER BY id`, [copyId]),
        rows(db, `SELECT ${columns} FROM ${table} WHERE course_id=? ORDER BY id`, [1]))
    }
    const copyQuiz = rows(db, 'SELECT id,title,status,description FROM quizzes WHERE course_id=?', [copyId])[0]
    assert.deepEqual({ title: copyQuiz.title, status: copyQuiz.status, description: copyQuiz.description },
      { title: 'Assessment', status: 'Draft', description: 'Details' })
    const copiedQuestion = rows(db, 'SELECT id,question_text,explanation FROM quiz_questions WHERE quiz_id=?', [copyQuiz.id])[0]
    assert.deepEqual({ text: copiedQuestion.question_text, explanation: copiedQuestion.explanation }, { text: 'Question', explanation: 'Explanation' })
    assert.deepEqual(rows(db, 'SELECT option_text,is_correct,position FROM quiz_options WHERE question_id=? ORDER BY position', [copiedQuestion.id]),
      rows(db, 'SELECT option_text,is_correct,position FROM quiz_options WHERE question_id=? ORDER BY position', [questionId]))
    assert.equal(rows(db, 'SELECT COUNT(*) AS n FROM enrollments WHERE course_id=?', [copyId])[0].n, 0)
    assert.equal(rows(db, 'SELECT COUNT(*) AS n FROM quiz_attempts WHERE quiz_id=?', [copyQuiz.id])[0].n, 0)
    db.close()
  } finally {
    await stop()
    await rm(dbPath, { force: true })
    await rmdir(dir)
  }
})
