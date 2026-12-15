import logo from '../assets/brand/trippups-globe-logo.png'
import './Brand.css'

export default function Brand({ variant = 'default' }: { variant?: 'default' | 'footer' | 'intro' }) {
  return <span className={`brand brand--${variant}`}>
    <span className="brand-mark">
      <svg viewBox="138 236 819 616" width="819" height="616" aria-hidden="true" focusable="false">
        <image href={logo} width="1403" height="1121" />
      </svg>
    </span>
    <span className="brand-wordmark">TripPups<span className="brand-period">.</span></span>
  </span>
}
