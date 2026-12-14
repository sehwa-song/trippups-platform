import { useLayoutEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import Navigation from './Navigation'
import SplitIntro, { shouldShowIntro } from './SplitIntro'
import Brand from './Brand'

export default function Layout() {
  const [intro, setIntro] = useState(shouldShowIntro)
  const { pathname } = useLocation()
  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname])
  return (
    <>
      {intro && <SplitIntro onComplete={() => setIntro(false)} />}
      <div className="site-contents" inert={intro}>
      <a className="skip-link" href="#main-content">본문으로 바로가기</a>
      <Navigation />

      <main id="main-content" tabIndex={-1}>
        <Outlet />
      </main>

      <footer>
        <div className="site-footer-inner">
          <div><Link className="site-footer-brand" to="/" aria-label="TripPups 홈"><Brand variant="footer" /></Link><p className="footer-description">작은 발견이 모여, 오래 기억될 여행이 됩니다.</p></div>
          <nav className="footer-links" aria-label="하단 메뉴"><Link to="/discover">여행지 탐색</Link><Link to="/guide">로컬 가이드</Link><Link to="/tools">여행 준비</Link><Link to="/mates">여행 메이트</Link><Link to="/activities">우리의 기록</Link></nav>
          <p className="footer-copyright">© 2026 TripPups · Made for your next journey.</p>
        </div>
      </footer>
      </div>
    </>
  )
}
