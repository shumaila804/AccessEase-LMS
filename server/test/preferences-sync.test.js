import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, rm, rmdir } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import jwt from 'jsonwebtoken'

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

test('accessibility preferences sync per account and survive server restarts', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'accessease-prefs-test-'))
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
        if ((await fetch(`${base}/api/preferences`)).status === 401) return
      } catch {
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    }
    throw new Error('Test server did not become ready')
  }
  const stop = async () => {
    if (child && child.exitCode === null) {
      const exited = once(child, 'exit')
      child.kill()
      await exited
    }
  }
  const headers = { authorization: `Bearer ${jwt.sign({ id: 1 }, secret)}`, 'content-type': 'application/json' }
  const get = async () => {
    const response = await fetch(`${base}/api/preferences`, { headers })
    assert.equal(response.status, 200)
    return response.json()
  }
  const put = async body => {
    const response = await fetch(`${base}/api/preferences`, { method: 'PUT', headers, body: JSON.stringify(body) })
    assert.equal(response.status, 200)
    return response.json()
  }

  try {
    await start()
    const preferences = {
      fontScale: 150, lineSpacing: 1.8, letterSpacing: 1.56, letterSpacingEm: 0.12, wordSpacing: 2,
      theme: 'dark', themeColor: 'plum', colorVision: 'tritanopia',
      underlineLinks: true, focusBorders: true, reduceMotion: true, keyboardPrompts: true, audioDescriptions: true,
      speech: { rate: 1.25, pitch: 1, volume: 0.8, voice: 'example-voice', readingAloud: true }
    }
    assert.deepEqual(await put(preferences), preferences)
    const otherHeaders = { authorization: `Bearer ${jwt.sign({ id: 2 }, secret)}` }
    const other = await fetch(`${base}/api/preferences`, { headers: otherHeaders })
    assert.notEqual((await other.json()).colorVision, 'tritanopia')

    await stop()
    await start()
    assert.deepEqual(await get(), preferences)

    const legacy = await put({ fontScale: 125, lineSpacing: 1.5, letterSpacing: 0, wordSpacing: 0, theme: 'light', colorVision: 'invalid' })
    assert.equal(legacy.colorVision, 'tritanopia')
    assert.deepEqual(legacy.speech, preferences.speech)
    assert.equal(legacy.themeColor, 'plum')
    assert.equal(legacy.audioDescriptions, true)
    assert.equal(legacy.letterSpacingEm, undefined)
    const bounded = await put({ ...legacy, letterSpacingEm: 2, speech: { ...preferences.speech, volume: 5 } })
    assert.equal(bounded.letterSpacingEm, 0.23)
    assert.equal(bounded.speech.volume, 1)
    assert.equal((await put({ ...bounded, audioDescriptions: false })).audioDescriptions, false)
  } finally {
    await stop()
    await rm(dbPath, { force: true })
    await rmdir(dir)
  }
})
