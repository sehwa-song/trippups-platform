import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { firebaseAuth } from '../../lib/firebase'
import { verifyBackendAccount } from './account'

type AuthState = {
  user: User | null | undefined
  backendAccountError: boolean
}

const AuthContext = createContext<AuthState | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthState['user']>(firebaseAuth ? undefined : null)
  const [failedUser, setFailedUser] = useState<User | null>(null)

  useEffect(() => {
    if (firebaseAuth) return onAuthStateChanged(firebaseAuth, (nextUser) => {
      setFailedUser(null)
      setUser(nextUser)
    }, () => setUser(null))
  }, [])

  useEffect(() => {
    if (!user) return
    const controller = new AbortController()

    void verifyBackendAccount(user, controller.signal).catch(() => {
      if (!controller.signal.aborted) setFailedUser(user)
    })

    return () => controller.abort()
  }, [user])

  return <AuthContext.Provider value={{ user, backendAccountError: Boolean(user && failedUser === user) }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const state = useContext(AuthContext)
  if (!state) throw new Error('AuthProvider에서 인증 상태를 제공해야 합니다.')
  return state
}

export function RequireAuth() {
  const { user } = useAuth()
  const { pathname } = useLocation()

  if (user === undefined) return <p role="status">로그인 상태를 확인하는 중입니다.</p>
  if (user === null) return <Navigate to="/login" state={{ returnTo: pathname.replace(/\/+$/, '').toLowerCase() }} replace />
  return <Outlet />
}
