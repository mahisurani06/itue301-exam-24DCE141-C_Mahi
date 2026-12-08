import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

function ProtectedRoute({ children, role: requiredRole, unauthorizedTo = '/' }) {
  const { user, token, role } = useAuth()
  const location = useLocation()

  if (!user || !token) {
    return <Navigate to="/" replace state={{ from: location }} />
  }

  if (requiredRole && role !== requiredRole) {
    return <Navigate to={unauthorizedTo} replace />
  }

  return children
}

export default ProtectedRoute
