import { useState, type FormEvent } from 'react'
import { FirebaseError } from 'firebase/app'
import { createUserWithEmailAndPassword, GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthProvider'
import { firebaseAuth } from '../lib/firebase'
import './TravelPages.css'

const authMessages: Record<string, string> = {
  'auth/email-already-in-use': '이미 가입된 이메일입니다. 로그인해 주세요.',
  'auth/account-exists-with-different-credential': '이 이메일은 다른 로그인 방식으로 등록되어 있습니다. 기존 방식으로 로그인해 주세요.',
  'auth/invalid-credential': '이메일 또는 비밀번호가 올바르지 않습니다.',
  'auth/invalid-email': '이메일 주소 형식을 확인해 주세요.',
  'auth/weak-password': '비밀번호가 가입 기준을 충족하지 않습니다.',
  'auth/password-does-not-meet-requirements': '비밀번호가 가입 기준을 충족하지 않습니다.',
  'auth/popup-blocked': 'Google 로그인 창이 차단되었습니다. 팝업을 허용하고 다시 시도해 주세요.',
  'auth/popup-closed-by-user': 'Google 로그인 창이 닫혔습니다. 다시 시도해 주세요.',
  'auth/unauthorized-domain': 'Firebase에서 현재 사이트의 로그인 도메인을 허용해야 합니다.',
  'auth/operation-not-allowed': 'Firebase에서 해당 로그인 제공업체를 활성화해야 합니다.',
  'auth/network-request-failed': '네트워크 연결을 확인하고 다시 시도해 주세요.',
  'auth/too-many-requests': '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.',
}

function authMessage(error: unknown, fallback: string) {
  return error instanceof FirebaseError ? authMessages[error.code] ?? fallback : fallback
}

export default function LoginPage() {
  const { user, backendAccountError } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const requestedPath = location.state?.returnTo
  const returnTo = ['/saved', '/account', '/trips', '/mates'].includes(requestedPath) ? requestedPath : '/swipe'
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!firebaseAuth || busy) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    setBusy(true)
    setError('')
    try {
      if (mode === 'register') await createUserWithEmailAndPassword(firebaseAuth, email, password)
      else await signInWithEmailAndPassword(firebaseAuth, email, password)
      navigate(returnTo, { replace: true })
    } catch (error) {
      setError(authMessage(error, mode === 'login' ? '로그인하지 못했습니다. 이메일과 비밀번호를 확인해 주세요.' : '가입을 완료하지 못했습니다. 이메일과 비밀번호를 확인해 주세요.'))
    } finally {
      setBusy(false)
    }
  }

  async function loginWithGoogle() {
    if (!firebaseAuth || busy) return
    setBusy(true)
    setError('')
    try {
      await signInWithPopup(firebaseAuth, new GoogleAuthProvider())
      navigate(returnTo, { replace: true })
    } catch (error) {
      setError(authMessage(error, 'Google 로그인에 실패했습니다. 다시 시도해 주세요.'))
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    if (!firebaseAuth || busy) return
    setBusy(true)
    setError('')
    try {
      await signOut(firebaseAuth)
    } catch {
      setError('로그아웃하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="travel-page travel-auth-page" aria-labelledby="login-title">
      <div className="travel-auth-card">
        <span className="page-eyebrow">YOUR NEXT CHAPTER STARTS HERE</span><h1 id="login-title">{mode === 'login' ? '로그인' : '회원가입'}</h1>
        {!firebaseAuth && <p className="travel-state" role="status">Firebase 웹 앱 설정을 추가하면 로그인과 계정별 저장을 사용할 수 있습니다.</p>}
        {firebaseAuth && user === undefined && <p role="status">로그인 상태를 확인하는 중입니다.</p>}
        {firebaseAuth && user === null && (
          <form className="travel-auth-form" onSubmit={submit}>
            <label>이메일<input type="email" name="email" autoComplete="email" required /></label>
            <label>비밀번호<input type="password" name="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'register' ? 6 : undefined} required /></label>
            <button className="travel-button travel-button-primary" type="submit" disabled={busy}>{mode === 'login' ? '로그인' : '가입하기'}</button>
            <button className="travel-button" type="button" disabled={busy} onClick={() => void loginWithGoogle()}>Google로 로그인</button>
            <button className="travel-button" type="button" disabled={busy} onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login') }}>
              {mode === 'login' ? '회원가입' : '로그인으로 돌아가기'}
            </button>
          </form>
        )}
        {user && <><p>{user.email || user.displayName || 'Firebase 계정'}으로 로그인했습니다.</p><button className="travel-button" type="button" disabled={busy} onClick={() => void logout()}>로그아웃</button></>}
        {backendAccountError && <p className="travel-state" role="status">로그인 상태는 유지됩니다. 서버에서 계정 정보를 확인하지 못했습니다.</p>}
        {error && <p className="travel-state" role="alert">{error}</p>}
        <Link className="travel-text-link" to="/swipe">여행지 스와이프</Link>
      </div>
    </section>
  )
}
