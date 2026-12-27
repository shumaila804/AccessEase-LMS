export function groupRecentActivity(events, limit = 5) {
  const groups = []
  const completions = new Map()
  for (const event of events) {
    const key = event.kind === 'completed'
      ? `${event.userId}:${event.courseId}:${event.timestamp.slice(0, 10)}`
      : null
    const existing = key && completions.get(key)
    if (existing) {
      existing.count++
      existing.label = `completed ${existing.count} lessons`
      continue
    }
    if (groups.length >= limit) continue
    const group = {
      ...event,
      id: `${event.kind}-${event.id}`,
      count: 1,
      label: event.kind === 'enrolled' ? 'enrolled in a course' : `completed ${event.lessonTitle}`
    }
    groups.push(group)
    if (key) completions.set(key, group)
  }
  return groups
}
