import type { User } from 'firebase/auth'

export async function verifyBackendAccount(user: User, signal: AbortSignal) {
  const token = await user.getIdToken()
  signal.throwIfAborted()

  const response = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
    signal,
  })
  if (!response.ok) throw new Error('서버에서 로그인 정보를 확인하지 못했습니다.')

  const account = await response.json()
  if (account.uid !== user.uid) throw new Error('서버의 계정 정보가 일치하지 않습니다.')
}
