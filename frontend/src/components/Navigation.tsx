import { useState } from 'react'
import { signOut } from 'firebase/auth'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthProvider'
import { firebaseAuth } from '../lib/firebase'

export default function Navigation() {
  const { user } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const [logoutFailed, setLogoutFailed] = useState(false)

  async function logout() {
    if (!firebaseAuth || signingOut) return
    setSigningOut(true)
    setLogoutFailed(false)
    try {
      await signOut(firebaseAuth)
    } catch {
      setLogoutFailed(true)
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <nav className="site-nav" aria-label="주 메뉴">
      <div className="site-nav-inner">
        <Link className="site-brand" to="/">TripPups</Link>

        <div className="site-nav-links">
          <NavLink to="/" end>홈</NavLink>
          <NavLink to="/discover">여행지 탐색</NavLink>
          <NavLink to="/swipe">스와이프</NavLink>
          <NavLink to="/trips">내 여행</NavLink>
          <NavLink to="/activities">활동 기록</NavLink>
          {user && <NavLink to="/account">내 프로필</NavLink>}
          {user === null ? (
            <NavLink className="site-nav-login" to="/login">로그인</NavLink>
          ) : (
            <button className="site-nav-login" type="button" disabled={user === undefined || signingOut} onClick={() => void logout()}>
              {user === undefined ? '확인 중' : signingOut ? '로그아웃 중' : '로그아웃'}
            </button>
          )}
        </div>
      </div>
      {user && logoutFailed && <p className="site-nav-auth-error" role="alert">로그아웃하지 못했습니다. 다시 시도해 주세요.</p>}
    </nav>
  )
}
