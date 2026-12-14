import { useEffect, useRef, useState } from 'react'
import './SplitIntro.css'
import Brand from './Brand'

const introKey = 'trippups:split-intro:v1'
export function shouldShowIntro() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try { return sessionStorage.getItem(introKey) !== 'seen' } catch { return false }
}

export default function SplitIntro({ onComplete }: { onComplete: () => void }) {
  const skip = useRef<HTMLButtonElement>(null)
  const [finished, setFinished] = useState(false)
  useEffect(() => {
    try { sessionStorage.setItem(introKey, 'seen') } catch { /* A blocked store never prevents entering the site. */ }
    const previous = document.activeElement as HTMLElement | null
    skip.current?.focus({ preventScroll: true })
    const timer = window.setTimeout(() => setFinished(true), 1700)
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setFinished(true) }
    window.addEventListener('keydown', close)
    return () => { clearTimeout(timer); window.removeEventListener('keydown', close); if (previous?.isConnected) previous.focus({ preventScroll: true }) }
  }, [])
  useEffect(() => { if (finished) onComplete() }, [finished, onComplete])
  return <div className="split-intro" role="dialog" aria-modal="true" aria-label="TripPups 여행의 시작">
    <div className="split-curtain split-curtain-left" aria-hidden="true"><span className="split-orbit" /></div>
    <div className="split-curtain split-curtain-right" aria-hidden="true"><span className="split-orbit" /></div>
    <div className="split-wordmark" aria-hidden="true"><Brand variant="intro" /><p>오래 기억될 여행의 시작</p><i /></div>
    <button ref={skip} type="button" className="split-skip" onClick={() => setFinished(true)}>건너뛰기 <span aria-hidden="true">↗</span></button>
  </div>
}
