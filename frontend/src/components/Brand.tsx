import logo from '../assets/brand/trippups-gold-logo.png'
import './Brand.css'

export default function Brand({ variant = 'default' }: { variant?: 'default' | 'footer' | 'intro' }) {
  return <span className={`brand brand--${variant}`}>
    <span className="brand-mark"><img src={logo} alt="" width="1536" height="1024" decoding="async" /></span>
    <span className="brand-wordmark">TripPups<span className="brand-period">.</span></span>
  </span>
}
