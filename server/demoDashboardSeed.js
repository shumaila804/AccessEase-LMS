import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'

export const DEMO_DASHBOARD_NAMES = ['Hamza R.', 'Zainab A.', 'Bilal T.', 'Sara M.', 'Ayesha K.', 'Omar N.', 'Maya S.', 'Ali H.', 'Nadia F.']

// Optional fictional dashboard data. Existing accounts and progress are never overwritten.
export async function seedDemoDashboard({ all, one, run }) {
  const courses = all("SELECT id FROM courses WHERE status='Published' ORDER BY id LIMIT 5")
  if (!courses.length) throw new Error('Demo dashboard data requires published courses')
  let inserted = 0
  for (const [index, name] of DEMO_DASHBOARD_NAMES.entries()) {
    const email = `dashboard-demo-${index + 1}@accessease.demo`
    if (one('SELECT id FROM users WHERE lower(email)=?', [email])) continue
    const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 10)
    const inactive = index < 3
    const enrolledDays = inactive ? 45 + index : 12 + index * 3
    run(
      "INSERT INTO users(name,email,password_hash,role,status,created_at,is_demo) VALUES(?,?,?,'student','active',datetime('now',?),1)",
      [name, email, passwordHash, `-${enrolledDays + 2} days`]
    )
    const userId = one('SELECT last_insert_rowid() id').id
    run('INSERT INTO preferences(user_id) VALUES(?)', [userId])
    for (const [courseIndex, course] of courses.entries()) {
      if (courseIndex > (index % courses.length)) continue
      run("INSERT INTO enrollments(user_id,course_id,enrolled_at) VALUES(?,?,datetime('now',?))", [
        userId, course.id, `-${enrolledDays} days`
      ])
      const lessons = all(
        "SELECT id FROM lessons WHERE course_id=? AND status='Published' ORDER BY module_number,position,id",
        [course.id]
      )
      const completed = index === 2 ? 0 : Math.min(lessons.length, 2 + ((index + courseIndex * 2) % 8))
      for (let lessonIndex = 0; lessonIndex < completed; lessonIndex++) {
        const age = inactive
          ? 9 + index + lessonIndex
          : Math.min(enrolledDays - 1, 1 + ((index * 5 + courseIndex * 3 + lessonIndex * 3) % (enrolledDays - 1)))
        run(
          "INSERT INTO progress(user_id,lesson_id,completed,started_at,completed_at) VALUES(?,?,1,datetime('now',?),datetime('now',?))",
          [userId, lessons[lessonIndex].id, `-${age} days`, `-${age} days`]
        )
      }
    }
    const features = ['high_contrast', 'large_text', 'text_to_speech', 'keyboard']
    for (const [featureIndex, feature] of features.entries()) {
      if ((index + featureIndex) % 3 !== 0) continue
      run("INSERT INTO accessibility_usage(user_id,feature,last_used_at) VALUES(?,?,datetime('now','-1 day'))", [userId, feature])
    }
    inserted++
  }
  return inserted
}
