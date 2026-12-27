export function dashboardForRole(role) {
  if (role === 'admin') return '/dashboard'
  if (role === 'student') return '/student/dashboard'
  return null
}
