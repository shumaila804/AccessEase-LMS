import React, { useEffect, useRef, useState } from 'react'
import { FileCheck2 } from 'lucide-react'
import api from './api'
import './certificates.css'

function CertificateDialog({ title, onClose, children, printable = false }) {
  const closeRef = useRef(null)
  const closeHandler = useRef(onClose)
  closeHandler.current = onClose
  useEffect(() => {
    const previous = document.activeElement
    closeRef.current?.focus()
    if (printable) document.body.classList.add('certificate-print-open')
    return () => {
      document.body.classList.remove('certificate-print-open')
      if (previous?.isConnected) previous.focus()
    }
  }, [printable])

  const onKeyDown = event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeHandler.current()
    }
    if (event.key !== 'Tab') return
    const buttons = [...event.currentTarget.querySelectorAll('button:not(:disabled)')]
    if (event.shiftKey && document.activeElement === buttons[0]) {
      event.preventDefault()
      buttons[buttons.length - 1]?.focus()
    } else if (!event.shiftKey && document.activeElement === buttons[buttons.length - 1]) {
      event.preventDefault()
      buttons[0]?.focus()
    }
  }
  return <div className="certificate-backdrop" onClick={onClose} role="presentation">
    <div className="certificate-dialog" role="dialog" aria-modal="true" aria-labelledby="certificate-dialog-title" onClick={event => event.stopPropagation()} onKeyDown={onKeyDown}>
      <div className="certificate-dialog-header">
        <h2 id="certificate-dialog-title">{title}</h2>
        <button ref={closeRef} type="button" className="simple-secondary" onClick={onClose}>Close</button>
      </div>
      {children}
    </div>
  </div>
}

const dateText = value => value ? `${value.replace(' ', 'T')}Z` : null
const formatDate = value => value ? new Date(dateText(value)).toLocaleDateString(undefined, { dateStyle: 'long', timeZone: 'UTC' }) : 'Not issued'

function Preview({ item, onClose }) {
  const revoked = Boolean(item.revokedAt)
  const issued = Boolean(item.reference)
  return <CertificateDialog title="Certificate preview" onClose={onClose} printable>
    <div className="certificate-document">
      <p className="certificate-document-brand">AccessEase · Accessible LMS</p>
      <p className="certificate-document-status">{revoked ? 'REVOKED — NOT VALID' : issued ? 'ISSUED' : 'PREVIEW ONLY — NOT ISSUED'}</p>
      <h3>Certificate of Completion</h3>
      <p>This {issued ? 'certificate was issued' : 'preview is prepared'} for</p>
      <strong>{item.studentName}</strong>
      <p>for the course</p>
      <strong>{item.courseTitle}</strong>
      <p>Issued: {formatDate(item.issuedAt)}</p>
      <p>Reference: {item.reference || 'Assigned upon issuance'}</p>
      {revoked && <p>Revoked: {formatDate(item.revokedAt)}</p>}
    </div>
    <div className="certificate-dialog-actions"><button type="button" className="simple-primary" onClick={() => window.print()}>Print preview</button></div>
  </CertificateDialog>
}

export default function CertificatesPage({ notify }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [stale, setStale] = useState(false)
  const [selectedId, setSelectedId] = useState('')
  const [rules, setRules] = useState({ minCompletion: '100', minQuizScore: '', requireReview: false })
  const [preview, setPreview] = useState(null)
  const [revoke, setRevoke] = useState(null)
  const [retry, setRetry] = useState(0)

  const load = async () => {
    const response = await api.get('/admin/certificates')
    if (!Array.isArray(response.data?.courses) || !Array.isArray(response.data?.entries) || !Array.isArray(response.data?.history)) {
      throw new Error('Unexpected certificate response')
    }
    return response.data
  }
  useEffect(() => {
    let active = true
    load().then(result => {
      if (!active) return
      setData(result)
      setSelectedId(current => result.courses.some(course => String(course.id) === current) ? current : String(result.courses[0]?.id || ''))
      setError('')
      setActionError('')
      setStale(false)
    }).catch(() => {
      if (!active) return
      setError('Certificate data could not be loaded. Please try again.')
      setActionError('Certificate data could not be refreshed. Please try again.')
    })
    return () => { active = false }
  }, [retry])

  const selectedCourse = data?.courses.find(course => String(course.id) === selectedId)
  useEffect(() => {
    if (!selectedCourse) return
    setRules({
      minCompletion: String(selectedCourse.rules.minCompletion),
      minQuizScore: selectedCourse.rules.minQuizScore === null ? '' : String(selectedCourse.rules.minQuizScore),
      requireReview: selectedCourse.rules.requireReview
    })
  }, [selectedCourse])

  const runAction = async (action, message) => {
    setBusy(true)
    setActionError('')
    let completed = false
    try {
      await action()
      completed = true
      const next = await load()
      setData(next)
      notify(message)
      return true
    } catch (err) {
      if (completed) setStale(true)
      setActionError(completed
        ? `${message}, but the list could not be refreshed. Reload the page before making further changes.`
        : err.response?.data?.error || 'The operation could not be completed. Please refresh and try again.')
      return completed
    } finally {
      setBusy(false)
    }
  }
  const saveRules = event => {
    event.preventDefault()
    if (!selectedCourse) return
    runAction(() => api.put(`/admin/certificates/rules/${selectedCourse.id}`, {
      minCompletion: Number(rules.minCompletion),
      minQuizScore: rules.minQuizScore === '' ? null : Number(rules.minQuizScore),
      requireReview: rules.requireReview
    }), 'Eligibility rules saved')
  }
  const issue = entry => runAction(
    () => api.post(`/admin/certificates/issue/${entry.courseId}/${entry.userId}`),
    'Certificate issued'
  )
  const review = entry => runAction(
    () => api.put(`/admin/certificates/review/${entry.courseId}/${entry.userId}`, { verified: !entry.reviewed }),
    entry.reviewed ? 'Verification removed' : 'Attendance/lab verified'
  )
  const confirmRevoke = async () => {
    if (await runAction(() => api.post(`/admin/certificates/${revoke.id}/revoke`), 'Certificate revoked')) setRevoke(null)
  }

  if (error && !data) return <div className="page-error" role="alert"><p>{error}</p><button type="button" className="simple-secondary" onClick={() => setRetry(value => value + 1)}>Try again</button></div>
  if (!data) return <p role="status">Loading certificate eligibility…</p>
  const locked = busy || stale

  return <div className="simple-page admin-analytics-page certificate-page">
    <header className="simple-heading"><h1>Certificate Eligibility &amp; Issuance</h1><p>Set course requirements, review learners and manage issued certificates.</p></header>
    {actionError && <div className="admin-inline-error" role="alert"><p>{actionError}</p>{stale && <button type="button" className="simple-secondary" onClick={() => setRetry(value => value + 1)}>Reload certificate data</button>}</div>}
    <section className="admin-panel" aria-labelledby="certificate-rules-title">
      <div className="admin-panel-heading"><div><h2 id="certificate-rules-title">Eligibility rules</h2><p>Rules apply per course. A quiz requirement checks the best graded attempt for every published quiz.</p></div></div>
      {data.courses.length ? <form className="certificate-rules-form" onSubmit={saveRules}>
        <label>Course
          <select value={selectedId} onChange={event => setSelectedId(event.target.value)} disabled={locked}>
            {data.courses.map(course => <option key={course.id} value={course.id}>{course.title}{course.status !== 'Published' ? ' (Draft)' : ''}</option>)}
          </select>
        </label>
        <label>Minimum lesson completion (%)
          <input type="number" min="0" max="100" step="0.01" required value={rules.minCompletion} onChange={event => setRules({ ...rules, minCompletion: event.target.value })} disabled={locked} />
        </label>
        <label>Minimum quiz score (%) <span className="certificate-hint">Leave blank if not required</span>
          <input type="number" min="0" max="100" step="0.01" value={rules.minQuizScore} onChange={event => setRules({ ...rules, minQuizScore: event.target.value })} disabled={locked} />
        </label>
        <label className="certificate-check"><input type="checkbox" checked={rules.requireReview} onChange={event => setRules({ ...rules, requireReview: event.target.checked })} disabled={locked} /> Require administrator attendance/lab verification</label>
        <button className="simple-primary" type="submit" disabled={locked}>Save rules</button>
      </form> : <p>No courses available.</p>}
      <p className="certificate-hint">Attendance is not tracked automatically. Administrators must verify it independently when required.</p>
    </section>

    <section className="admin-panel" aria-labelledby="certificate-queue-title">
      <div className="admin-panel-heading"><div><h2 id="certificate-queue-title">Student eligibility queue</h2><p>Only registered, non-demo students with course enrollments are shown. Quiz score is the lowest best graded score among published quizzes with graded attempts.</p></div></div>
      <div className="simple-table-wrap" role="region" aria-label="Certificate eligibility table, scroll horizontally for all columns" tabIndex="0">
        <table className="simple-table certificate-table">
          <caption>Student certificate eligibility and actions</caption>
          <thead><tr><th scope="col">Student</th><th scope="col">Course</th><th scope="col">Completion</th><th scope="col">Quiz score</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
          <tbody>{data.entries.length ? data.entries.map(entry => <tr key={`${entry.userId}-${entry.courseId}`}>
            <th scope="row">{entry.studentName}<small>{entry.email}</small></th>
            <td>{entry.courseTitle}</td>
            <td>{entry.completion}%</td><td>{entry.quizScore === null ? '—' : `${entry.quizScore}%`}</td>
            <td><strong>{entry.status}</strong>{entry.status === 'Pending Review' && <small>{entry.reasons.join('; ')}</small>}</td>
            <td><div className="certificate-actions">
              <button type="button" className="simple-secondary" onClick={() => setPreview(entry.issuance || entry)} aria-label={`Preview certificate for ${entry.studentName}, ${entry.courseTitle}`}>Preview</button>
              {entry.status === 'Issued'
                ? <button type="button" className="simple-secondary" disabled={locked} onClick={() => setRevoke(entry.issuance)} aria-label={`Revoke certificate for ${entry.studentName}, ${entry.courseTitle}`}>Revoke</button>
                : <button type="button" className="simple-primary" disabled={locked || entry.status !== 'Eligible'} onClick={() => issue(entry)} aria-label={`Issue certificate for ${entry.studentName}, ${entry.courseTitle}`}><FileCheck2 size={16} aria-hidden="true" /> Issue certificate</button>}
              {entry.rules.requireReview && <button type="button" className="simple-secondary" disabled={locked} onClick={() => review(entry)} aria-label={`${entry.reviewed ? 'Remove' : 'Mark'} attendance or lab verification for ${entry.studentName}, ${entry.courseTitle}`}>{entry.reviewed ? 'Undo verification' : 'Mark verified'}</button>}
            </div></td>
          </tr>) : <tr><td colSpan="6">No registered student enrollments yet.</td></tr>}</tbody>
        </table>
      </div>
    </section>

    <section className="admin-panel" aria-labelledby="certificate-history-title">
      <div className="admin-panel-heading"><div><h2 id="certificate-history-title">Issuance history</h2><p>Revoked records remain available for review.</p></div></div>
      <div className="simple-table-wrap" role="region" aria-label="Certificate issuance history, scroll horizontally for all columns" tabIndex="0">
        <table className="simple-table certificate-table">
          <caption>Issued and revoked certificates</caption>
          <thead><tr><th scope="col">Student</th><th scope="col">Course</th><th scope="col">Reference</th><th scope="col">Issued</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
          <tbody>{data.history.length ? data.history.map(item => <tr key={item.id}>
            <th scope="row">{item.studentName}</th><td>{item.courseTitle}</td><td>{item.reference}</td><td>{formatDate(item.issuedAt)}</td>
            <td>{item.revokedAt ? `Revoked ${formatDate(item.revokedAt)}` : 'Issued'}</td>
            <td><div className="certificate-actions">
              <button type="button" className="simple-secondary" onClick={() => setPreview(item)} aria-label={`Preview certificate ${item.reference}`}>Preview</button>
              {!item.revokedAt && <button type="button" className="simple-secondary" disabled={locked} onClick={() => setRevoke(item)} aria-label={`Revoke certificate ${item.reference}`}>Revoke</button>}
            </div></td>
          </tr>) : <tr><td colSpan="6">No certificates have been issued.</td></tr>}</tbody>
        </table>
      </div>
    </section>
    {preview && <Preview item={preview} onClose={() => setPreview(null)} />}
    {revoke && <CertificateDialog title="Revoke certificate" onClose={() => setRevoke(null)}>
      <p>Revoke {revoke.reference} for {revoke.studentName}? The record will remain in issuance history.</p>
      <div className="certificate-dialog-actions">
        <button type="button" className="simple-secondary" onClick={() => setRevoke(null)} disabled={busy}>Cancel</button>
        <button type="button" className="simple-primary" onClick={confirmRevoke} disabled={busy}>Revoke certificate</button>
      </div>
      {actionError && <p role="alert" className="admin-inline-error">{actionError}</p>}
    </CertificateDialog>}
  </div>
}
