import { useCallback, useMemo, useState } from 'react'
import { AuthContext } from './contextValue'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [role, setRole] = useState(null)

  const login = useCallback((userData, accessToken) => {
    if (!userData || !accessToken) {
      throw new Error('A user and access token are required to sign in.')
    }

    setUser(userData)
    setToken(accessToken)
    setRole(userData.role ?? null)
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    setToken(null)
    setRole(null)
  }, [])

  const value = useMemo(
    () => ({ user, token, role, login, logout }),
    [user, token, role, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
