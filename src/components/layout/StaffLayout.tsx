import { Navigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import Layout from './Layout'

/**
 * The staff app's layout, closed to student logins: a student who lands on
 * any staff page (a bookmark, the default /dashboard redirect) is sent to
 * their own portal instead.
 */
export default function StaffLayout() {
  const { user } = useAuth()
  if (user?.role === 'student') return <Navigate to="/student" replace />
  return <Layout />
}
