import test from 'node:test'
import assert from 'node:assert/strict'
import { groupRecentActivity } from '../dashboardActivity.js'

const event = (id, userId, courseId, timestamp, kind = 'completed') => ({
  id, userId, courseId, timestamp, kind,
  name: 'Student', courseTitle: `Course ${courseId}`, lessonTitle: `Lesson ${id}`
})

test('groups same-day completions across interleaved events before applying the limit', () => {
  const events = [
    ...Array.from({ length: 12 }, (_, index) => event(index + 1, 1, 1, '2026-11-10 12:00:00')),
    event(13, 1, 2, '2026-11-10 11:00:00'),
    event(14, 1, 1, '2026-11-10 10:00:00'),
    event(15, 2, 1, '2026-11-10 09:00:00'),
    event(16, 2, 1, '2026-11-10 08:00:00', 'enrolled'),
    event(17, 3, 1, '2026-11-10 07:00:00'),
    event(18, 4, 1, '2026-11-10 06:00:00'),
    event(19, 1, 1, '2026-11-10 05:00:00')
  ]
  const groups = groupRecentActivity(events)
  assert.equal(groups.length, 5)
  assert.equal(groups[0].count, 14)
  assert.equal(groups[0].label, 'completed 14 lessons')
  assert.deepEqual(groups.slice(1).map(group => group.id), [
    'completed-13', 'completed-15', 'enrolled-16', 'completed-17'
  ])
})

test('does not combine different days, students with the same name, or enrollments', () => {
  const groups = groupRecentActivity([
    event(1, 1, 1, '2026-11-10 12:00:00'),
    event(2, 1, 1, '2026-11-09 12:00:00'),
    event(3, 2, 1, '2026-11-09 11:00:00'),
    event(4, 2, 1, '2026-11-09 10:00:00', 'enrolled'),
    event(5, 2, 1, '2026-11-09 09:00:00')
  ])
  assert.equal(groups.length, 4)
  assert.deepEqual(groups.map(group => group.count), [1, 1, 2, 1])
  assert.equal(groups[0].lessonTitle, 'Lesson 1')
  assert.equal(groups[3].label, 'enrolled in a course')
})
