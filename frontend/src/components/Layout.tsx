import { Link, Outlet } from 'react-router-dom'
import Navigation from './Navigation'

export default function Layout() {
  return (
    <>
      <Navigation />

      <main>
        <Outlet />
      </main>

      <footer>
        <div className="site-footer-inner">
          <Link className="site-footer-brand" to="/">TripPups</Link>
          <p>© 2026 TripPups</p>
        </div>
      </footer>
    </>
  )
}
