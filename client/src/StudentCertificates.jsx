import React, { useEffect, useState } from 'react'
import api from './api'
import './student-dashboard.css'

const issueDate = value => new Date(`${value.replace(' ', 'T')}Z`).toLocaleDateString(undefined, {
  dateStyle: 'medium', timeZone: 'UTC'
})

export default function StudentCertificates() {
  const [records, setRecords] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    api.get('/student/certificates').then(({ data }) => {
      if (!Array.isArray(data)) throw new Error('Unexpected certificate response')
      if (active) { setRecords(data); setError('') }
    }).catch(() => {
      if (active) setError('Your certificates could not be loaded. Please try again.')
    })
    return () => { active = false }
  }, [retry])

  const verify = async record => {
    setBusy(record.id)
    setError('')
    setNotice('')
    try {
      const { data } = await api.get(`/student/certificates/${record.id}/verify`)
      if (data.status === 'issued') setNotice(`${record.courseTitle}: certificate is currently issued.`)
      else if (data.status === 'revoked') {
        setRecords(current => current.filter(item => item.id !== record.id))
        setError(`${record.courseTitle}: this certificate has been revoked.`)
      } else throw new Error('Unexpected verification response')
    } catch (err) {
      setError(err.response?.data?.error || 'Certificate status could not be verified. Please try again.')
    } finally {
      setBusy(null)
    }
  }
  const download = async record => {
    setBusy(record.id)
    setError('')
    setNotice('')
    try {
      const response = await api.get(`/student/certificates/${record.id}/download`, { responseType: 'blob' })
      const url = URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `accessease-certificate-${record.id}.html`
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setNotice('Certificate downloaded. Open it in your browser to print or save as PDF.')
    } catch (err) {
      if (err.response?.status === 410) {
        setRecords(current => current.filter(item => item.id !== record.id))
        setError(`${record.courseTitle}: this certificate has been revoked.`)
      } else setError('The certificate could not be downloaded. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  return <div className="student-page">
    <header><h1>My Certificates</h1><p>Download your issued certificates or privately check their current status.</p></header>
    {error && <div role="alert" className="student-feedback">{error} {!records && <button type="button" className="simple-secondary" onClick={() => setRetry(value => value + 1)}>Try again</button>}</div>}
    {notice && <p role="status" className="student-feedback">{notice}</p>}
    {!records ? !error && <p role="status">Loading your certificates…</p> : records.length ? (
      <ul className="student-certificate-list">
        {records.map(record => <li className="student-card" key={record.id}>
          <div><h2>{record.courseTitle}</h2><p>Issued to {record.studentName} · {issueDate(record.issuedAt)} (UTC)</p><p>Reference: {record.reference}</p></div>
          <div className="student-certificate-actions">
            <button type="button" className="simple-primary" disabled={busy !== null} onClick={() => download(record)} aria-label={`Download certificate for ${record.courseTitle}`}>Download</button>
            <button type="button" className="simple-secondary" disabled={busy !== null} onClick={() => verify(record)} aria-label={`Verify certificate for ${record.courseTitle}`}>Verify status</button>
          </div>
        </li>)}
      </ul>
    ) : <section className="student-card"><h2>No issued certificates yet</h2><p>Your certificates will appear here after an administrator issues them.</p></section>}
    <p className="student-note">Verification checks the current status privately in your account. Downloaded copies cannot reflect later revocation.</p>
  </div>
}
