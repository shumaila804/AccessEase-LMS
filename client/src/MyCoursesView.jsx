import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import './simple-pages.css'

const courseStatus = course => course.learningStatus || (Number(course.progress) >= 100 ? 'Completed' : Number(course.progress) > 0 ? 'In Progress' : 'Not Started')

export default function MyCoursesView({ courses }) {
  const [filter, setFilter] = useState('all')
  const inProgress = courses.filter(course => courseStatus(course) === 'In Progress').length
  const completed = courses.filter(course => courseStatus(course) === 'Completed').length
  const notStarted = courses.filter(course => courseStatus(course) === 'Not Started').length
  const options = [
    { value: 'all', label: 'All', count: courses.length },
    { value: 'In Progress', label: 'In progress', count: inProgress },
    { value: 'Completed', label: 'Completed', count: completed },
    ...(notStarted ? [{ value: 'Not Started', label: 'Not started', count: notStarted }] : [])
  ]
  const visible = filter === 'all' ? courses : courses.filter(course => courseStatus(course) === filter)

  return (
    <div className="simple-page">
      <header className="simple-heading">
        <h1>My Courses</h1>
        <p>{inProgress} {inProgress === 1 ? 'course' : 'courses'} in progress.</p>
      </header>
      <div className="simple-filters" role="group" aria-label="Filter enrolled courses">
        {options.map(option => <button key={option.value} type="button" aria-pressed={filter === option.value} onClick={() => setFilter(option.value)}>{option.label} ({option.count})</button>)}
      </div>
      <div className="simple-course-list">
        {visible.map(course => {
          const progress = Math.min(100, Math.max(0, Number(course.progress) || 0))
          const completedCourse = courseStatus(course) === 'Completed'
          const lessonId = (!completedCourse && course.lastAccessedLesson && !course.lastAccessedLesson.completed ? course.lastAccessedLesson.id : course.nextLessonId) || course.nextLesson?.id
          return (
            <article className="simple-course-row" key={course.id}>
              <div className="simple-course-title">
                <h2><Link to={`/course/${course.id}`}>{course.title}</Link></h2>
                {course.category && <p>{course.category}</p>}
              </div>
              <div className="simple-progress-wrap">
                <div className="simple-progress" role="progressbar" aria-label={`${course.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                  <span style={{ width: `${progress}%` }} />
                </div>
                <span>{progress}%</span>
              </div>
              <Link className="simple-primary" to={completedCourse || !lessonId ? `/course/${course.id}` : `/lesson/${lessonId}`} aria-label={`Continue ${course.title}`}>
                Continue
              </Link>
            </article>
          )
        })}
      </div>
      {!visible.length && <p className="simple-empty">{courses.length ? 'No courses match this filter.' : "You haven't enrolled in any courses yet."}</p>}
      <Link className="simple-library-link" to="/courses">Explore Course Library</Link>
    </div>
  )
}
