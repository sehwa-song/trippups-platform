import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import palace from '../assets/gyeongbokgung-sunset.jpg'
import river from '../assets/han-river-sunset.jpg'
import busan from '../assets/busan.jpg'
import './HeroCarousel.css'

const slides = [
  { image: palace, alt: '노을빛 경복궁과 서울타워', place: '서울, 경복궁에서 맞이한 저녁', region: 'seoul', label: '고궁 사이로 번지는 노을', tag: 'SEOUL · GOLDEN HOUR' },
  { image: river, alt: '해 질 무렵 한강의 풍경', place: '서울, 한강을 따라 걷는 시간', region: 'seoul', label: '조금 느리게, 강을 따라서', tag: 'SEOUL · SLOW MOMENTS' },
  { image: busan, alt: '부산 바다와 해안 풍경', place: '부산, 바다가 들려주는 이야기', region: 'gyeongsang', label: '파도 소리가 이끄는 여행', tag: 'BUSAN · COASTAL DAYS' },
]
export default function HeroCarousel() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [hidden, setHidden] = useState(document.hidden)
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [scrollY, setScrollY] = useState(() => window.scrollY)
  const active = slides[index]
  const pointer = useRef<{x:number;y:number} | null>(null)
  useEffect(() => {
    const scroll = () => setScrollY(window.scrollY)
    const visibility = () => setHidden(document.hidden)
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const motion = () => setReduced(media.matches)
    window.addEventListener('scroll', scroll, { passive: true }); document.addEventListener('visibilitychange', visibility); media.addEventListener('change', motion)
    return () => { window.removeEventListener('scroll', scroll); document.removeEventListener('visibilitychange', visibility); media.removeEventListener('change', motion) }
  }, [])
  useEffect(() => {
    if (paused || hovered || focused || hidden || reduced) return
    const timer = window.setTimeout(() => setIndex(previous => (previous + 1) % slides.length), 6500)
    return () => clearTimeout(timer)
  }, [index, paused, hovered, focused, hidden, reduced])
  const style = { '--hero-scale': Math.max(.96, 1 - Math.max(0, scrollY) / 6000), '--hero-radius': `${Math.min(24, scrollY / 11)}px` } as CSSProperties
  return <section className="hero" aria-labelledby="home-title" aria-roledescription="캐러셀" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocusCapture={() => setFocused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}>
    <div className="hero-panel" style={style} onPointerDown={event => { if (event.isPrimary && !(event.target as Element).closest('button,a')) pointer.current = { x: event.clientX, y: event.clientY } }} onPointerCancel={() => { pointer.current = null }} onPointerUp={event => { const start = pointer.current; pointer.current = null; if (start && Math.abs(event.clientX - start.x) > 55 && Math.abs(event.clientX - start.x) > Math.abs(event.clientY - start.y)) setIndex(previous => (previous + (event.clientX < start.x ? 1 : slides.length - 1)) % slides.length) }}>
      <div className="hero-media">{slides.map((slide, number) => <img key={slide.image} className="hero-image carousel-image" data-active={index === number} src={slide.image} alt={slide.alt} aria-hidden={index !== number} width="1900" height="828" fetchPriority={number === 0 ? 'high' : 'auto'} />)}</div>
      <div className="hero-content"><span className="hero-eyebrow">A LITTLE CLOSER TO KOREA</span><h1 id="home-title">마음이 머무는 곳,<br />나의 다음 여행.</h1><p>낯선 골목의 설렘부터 함께 걷는 즐거움까지.<br />나의 취향으로 채우는 한국 여행을 시작해 보세요.</p><Link className="hero-cta" to={`/discover?region=${active.region}`}>여행 시작하기 <span aria-hidden="true">→</span></Link></div>
      <div className="carousel-caption"><span>{active.tag}</span><strong>{active.label}</strong><small>{active.place}</small></div>
      <div className="carousel-controls" aria-label="메인 배너 제어"><span className="carousel-count">0{index + 1}<i />0{slides.length}</span><button type="button" aria-label="이전 배너" onClick={() => setIndex((index + slides.length - 1) % slides.length)}>←</button><button type="button" aria-label="다음 배너" onClick={() => setIndex((index + 1) % slides.length)}>→</button><button type="button" aria-label={paused || reduced ? '배너 자동 재생' : '배너 자동 재생 정지'} disabled={reduced} onClick={() => setPaused(!paused)}>{paused || reduced ? '▶' : 'Ⅱ'}</button></div>
      <div className="carousel-dots" aria-label="배너 선택">{slides.map((slide, number) => <button key={slide.tag} type="button" aria-label={`${number + 1}번째 배너: ${slide.label}`} aria-pressed={number === index} onClick={() => setIndex(number)}><span /></button>)}</div>
    </div>
  </section>
}
