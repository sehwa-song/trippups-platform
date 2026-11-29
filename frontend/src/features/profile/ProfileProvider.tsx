import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthProvider'
import type { UserProfile } from './profileStore'

type ProfileState = { uid: string; profile?: UserProfile; error?: boolean }
type ProfileContextValue = { profile: UserProfile | null; loading: boolean; error: boolean; retry: () => void }
const ProfileContext = createContext<ProfileContextValue | undefined>(undefined)

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [snapshot, setSnapshot] = useState<ProfileState>()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!user) {
      setSnapshot(undefined)
      return
    }
    let active = true
    let stop: (() => void) | undefined
    const reportError = () => { if (active) setSnapshot({ uid: user.uid, error: true }) }

    void import('./profileStore').then(async ({ initializeUserProfile, watchUserProfile }) => {
      if (!active) return
      await initializeUserProfile(user)
      if (active) stop = watchUserProfile(user.uid, (profile) => {
        if (active) setSnapshot({ uid: user.uid, profile })
      }, reportError)
    }).catch(reportError)

    return () => {
      active = false
      stop?.()
    }
  }, [user, attempt])

  const current = snapshot?.uid === user?.uid ? snapshot : undefined
  return (
    <ProfileContext.Provider value={{
      profile: current?.profile ?? null,
      loading: Boolean(user && !current),
      error: Boolean(current?.error),
      retry: () => { setSnapshot(undefined); setAttempt((previous) => previous + 1) },
    }}>
      {children}
    </ProfileContext.Provider>
  )
}

export function useProfile() {
  const value = useContext(ProfileContext)
  if (!value) throw new Error('ProfileProvider에서 프로필 상태를 제공해야 합니다.')
  return value
}
