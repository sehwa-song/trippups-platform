import { useEffect, useRef, useState } from 'react'
import { signOut } from 'firebase/auth'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthProvider'
import { firebaseAuth } from '../lib/firebase'
import Brand from './Brand'

export default function Navigation() {
  const { user } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const [logoutFailed, setLogoutFailed] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const more = useRef<HTMLDetailsElement>(null)
  useEffect(() => { setMenuOpen(false); if (more.current) more.current.open = false }, [pathname])

  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') { setMenuOpen(false); if (more.current) more.current.open = false } }
    const outside = (event: PointerEvent) => { if (more.current && !more.current.contains(event.target as Node)) more.current.open = false }
    window.addEventListener('keydown', close)
    document.addEventListener('pointerdown', outside)
    return () => { window.removeEventListener('keydown', close); document.removeEventListener('pointerdown', outside) }
  }, [])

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
        <Link className="site-brand" to="/" aria-label="TripPups 홈" onClick={() => setMenuOpen(false)}><Brand /></Link>
        <button className="nav-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="site-navigation"
          aria-label={menuOpen ? '메뉴 닫기' : '메뉴 열기'} onClick={() => setMenuOpen(!menuOpen)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={menuOpen ? 'm6 6 12 12M18 6 6 18' : 'M4 6h16M4 12h16M4 18h16'} /></svg>
        </button>

        <div className="site-nav-links" id="site-navigation" data-open={menuOpen} onClick={event => { if ((event.target as Element).closest('a,button')) setMenuOpen(false) }}>
          <NavLink to="/" end>홈</NavLink>
          <NavLink to="/discover">여행지 탐색</NavLink>
          <NavLink to="/swipe">스와이프</NavLink>
          <NavLink to="/trips">내 여행</NavLink>
          <NavLink to="/mates">여행 메이트</NavLink>
          <details className="nav-more" ref={more}><summary>더 둘러보기</summary><div className="nav-more-menu"><NavLink to="/guide">로컬 가이드 ↗</NavLink><NavLink to="/tools">여행 준비 노트 ↗</NavLink><NavLink to="/activities">활동 기록 ↗</NavLink></div></details>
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
