import React from 'react'
import { Link } from 'react-router-dom'
import './simple-pages.css'

export default function ProgressView({ data, quizAverages, courseActivity, quizzesUnavailable, activityUnavailable, formatRelativeTime, formatLearningTime }) {
  const history = (data.completedDetails || []).slice(0, 10)
  const inProgressLessons = data.courses.filter(course => course.completed > 0 && course.completed < course.total).reduce((total, course) => total + course.total - course.completed, 0)
  const notStartedLessons = data.courses.filter(course => course.completed === 0).reduce((total, course) => total + course.total, 0)
  return (
    <div className="simple-page">
      <header className="simple-heading">
        <h1>My Progress</h1>
        <p>Your learning at a glance.</p>
      </header>
      <div className="simple-stats" aria-label="Progress summary">
        <div><strong>{data.stats.rate}%</strong><span>Overall</span></div>
        <div><strong>{data.stats.completed} / {data.stats.totalLessons || 0}</strong><span>Lessons done</span></div>
        <div><strong>{data.stats.courses}</strong><span>Enrolled courses</span></div>
        <div><strong>{formatLearningTime(data.stats.minutes)}</strong><span>Study time</span></div>
      </div>
      {data.courses.length ? (
        <div className="simple-table-wrap" role="region" aria-label="Course progress table" tabIndex={0}>
          <table className="simple-table">
            <thead><tr><th scope="col">Course</th><th scope="col">Progress</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {data.courses.map(course => {
                const progress = Math.min(100, Math.max(0, Number(course.progress) || 0))
                const status = progress >= 100 ? 'Completed' : progress > 0 ? 'In progress' : 'Not started'
                return (
                  <tr key={course.id}>
                    <th scope="row"><Link to={`/course/${course.id}`}>{course.title}</Link></th>
                    <td><div className="simple-progress-wrap">
                      <div className="simple-progress" role="progressbar" aria-label={`${course.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>
                      <span>{progress}%</span>
                    </div></td>
                    <td><span className="simple-status">{status}</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="simple-empty">Your enrolled courses will appear here. <Link to="/courses">Explore courses</Link></p>}
      <details className="simple-details">
        <summary>More progress details</summary>
        <p>{data.stats.assignmentsCompleted || 0} / {data.stats.assignmentsTotal || 0} labs completed</p>
        <p>Lessons: {data.stats.completed} completed | {inProgressLessons} in progress | {notStartedLessons} not started</p>
        {data.courses.map(course => (
          <section key={course.id}>
            <h2>{course.title}</h2>
            <p>Modules: {course.moduleCount ?? '—'} | Lessons: {course.completed} / {course.total} | Labs: {course.assignmentsCompleted || 0} / {course.assignmentsTotal || 0}</p>
            <p>Quiz average: {quizzesUnavailable ? 'Unavailable' : quizAverages[course.id] === undefined ? '—' : `${quizAverages[course.id]}%`} | Last active: {activityUnavailable ? 'Unavailable' : courseActivity[course.id] ? formatRelativeTime(courseActivity[course.id]) : '—'}</p>
          </section>
        ))}
        {history.length > 0 && <section>
          <h2>Recently completed lessons</h2>
          <p>{data.completedDetails.length} total completed</p>
          <ul>{history.map(item => <li key={item.id}><Link to={`/lesson/${item.id}`}>{item.title}</Link> - {item.courseTitle} - {item.moduleTitle} - {item.duration} - {formatRelativeTime(item.completedAt)}</li>)}</ul>
        </section>}
      </details>
    </div>
  )
}
