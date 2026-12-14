import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import HeroCarousel from '../components/HeroCarousel'
import TravelSelect from '../components/ui/TravelSelect'
import { regions } from '../features/discover/regions'
import seoulImage from '../assets/seoul.jpg'
import sokchoImage from '../assets/sokcho.jpg'
import jejuImage from '../assets/jeju.jpg'
import palaceNight from '../assets/gyeongbokgung-night.jpg'
import walkingImage from '../assets/activities/meetup-1114-dobong-walk-640.webp'
import './HomePage.css'

const features = [
  {
    title: '여행지 탐색',
    image: jejuImage,
    label: 'FIND YOUR NEXT PLACE',
    route: '/discover',
    description: '관심 있는 한국 여행지를 찾아보세요.',
    icon: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>,
  },
  {
    title: '내 여행',
    image: palaceNight,
    label: 'MAKE IT YOUR JOURNEY',
    route: '/trips',
    description: '선택한 여행지로 나만의 일정을 만들어보세요.',
    icon: <><rect x="4" y="6" width="16" height="15" rx="2" /><path d="M8 3v5m8-5v5M4 11h16m-11 5 2 2 4-4" /></>,
  },
  {
    title: '여행 메이트',
    image: walkingImage,
    label: 'BETTER WHEN SHARED',
    route: '/mates',
    description: '나와 잘 맞는 여행 메이트를 찾아보세요.',
    icon: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m1-15a3 3 0 0 1 0 6m2 3a4 4 0 0 1 3 4v2" /></>,
  },
]

const destinations = [
  {
    name: '서울',
    region: 'seoul',
    category: '도시·문화',
    image: seoulImage,
    alt: '광화문 앞 세종대로가 이어지는 서울 도심',
    description: '고궁과 활기찬 도심을 한 번에 만나는 여행.',
  },
  {
    name: '강원 속초',
    region: 'gangwon',
    category: '산과 바다',
    image: sokchoImage,
    alt: '설악산 공룡능선에서 바라본 울산바위',
    description: '설악산의 바위 능선과 속초 바다를 함께 만나는 여행.',
  },
  {
    name: '제주',
    region: 'jeju',
    category: '섬 여행',
    image: jejuImage,
    alt: '바다를 배경으로 솟아 있는 제주 성산일출봉',
    description: '성산일출봉과 푸른 바다를 따라 걷는 섬 여행.',
  },
]

export default function HomePage() {
  const navigate = useNavigate()
  const [region, setRegion] = useState('seoul')
  const [interest, setInterest] = useState('')
  function search(event: FormEvent) { event.preventDefault(); navigate(`/discover?${new URLSearchParams({ region, ...(interest ? { q: interest } : {}) })}`) }

  return (
    <div className="home-page">
      <HeroCarousel />
      <form className="home-journey-search" onSubmit={search} aria-label="나의 여행 찾기"><div className="home-search-intro"><span className="page-eyebrow">WHERE TO NEXT?</span><strong>이번 여행은,<br />어떤 기분인가요?</strong></div><label><span>마음이 향하는 곳</span><TravelSelect label="여행할 지역" value={region} onChange={setRegion} options={regions.map(({id,name})=>({value:id,label:name}))} /></label><label><span>오늘의 여행 취향</span><TravelSelect label="여행 관심사" value={interest} onChange={setInterest} options={[{value:'',label:'모든 순간이 좋아요'},...['자연','역사·문화','야경','바다','체험'].map(value=>({value,label:value}))]} /></label><button type="submit" className="travel-button travel-button-primary">나의 여행 찾기 <span aria-hidden="true">↗</span></button></form>

      <section className="home-section features-section" aria-labelledby="features-title">
        <span className="page-eyebrow">YOUR JOURNEY, YOUR WAY</span>
        <h2 id="features-title">좋은 여행은, 작은 발견에서.</h2>
        <div className="home-grid">
          {features.map(({ title, description, icon, route, image, label }, index) => (
            <Link to={route} className="feature-card" key={title}>
              <img className="feature-photo" src={image} alt="" loading="lazy" />
              <span className="feature-topline"><span>0{index + 1}</span><span>{label}</span></span>
              <span className="feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
                  {icon}
                </svg>
              </span>
              <h3>{title}</h3>
              <p>{description}</p>
              <span className="feature-card-action">둘러보기 <span className="round-arrow" aria-hidden="true">↗</span></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section destinations-section" aria-labelledby="destinations-title">
        <span className="page-eyebrow">PLACES TO FALL IN LOVE WITH</span>
        <h2 id="destinations-title">이번에는, 어디로 떠날까요?</h2>
        <p className="destination-intro">서울을 중심으로 전국의 여행지를 소개합니다.</p>
        <div className="home-grid">
          {destinations.map(({ name, region, category, image, alt, description }, index) => (
            <Link to={`/discover?region=${region}`} className="destination-card" key={name}>
              <span className="destination-overline">0{index + 1} / KOREA JOURNAL</span>
              <div className="destination-photo">
                <img src={image} alt={alt} loading="lazy" decoding="async" />
              </div>
              <div className="destination-content">
                <div className="destination-title">
                  <h3>{name}</h3>
                  <span className="destination-badge">{category}</span>
                </div>
                <p>{description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="home-section home-local-feature" aria-labelledby="home-local-title">
        <div className="home-local-photo">
          <img src="/guide-photos/place-yeontral-park.webp" alt="경의선숲길 연남동 구간의 산책 풍경" loading="lazy" />
          <span className="local-photo-kicker">THE NEIGHBORHOOD JOURNAL</span>
          <div className="local-photo-caption"><span>SEOUL, YEONNAM</span><strong>골목의 속도로,<br />여행의 깊이로.</strong></div>
          <span className="local-photo-credit"><a href="https://commons.wikimedia.org/wiki/File:Yeontral_Park,_Hongdae.png" target="_blank" rel="noreferrer">Brit in Seoul</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0" target="_blank" rel="noreferrer">CC BY-SA 4.0</a> · 화면 크롭</span>
        </div>
        <div className="home-local-copy"><span className="page-eyebrow">A LITTLE FURTHER, A LITTLE CLOSER</span><h2 id="home-local-title">유명한 곳 다음엔,<br />동네의 작은 발견.</h2><p>을지로의 오래된 맛집, 신촌의 산책길.<br />계획에 없던 순간까지 여행이 될 수 있도록.</p><div className="home-local-stats"><span><strong>101</strong>개의 장소</span><i /><span><strong>02</strong>개의 산책 코스</span></div><Link className="travel-button travel-button-primary" to="/guide">나만의 동네 발견하기 <span aria-hidden="true">↗</span></Link><div className="home-local-tags"><Link to="/guide?area=sinchon">신촌 산책 ↗</Link><Link to="/guide?area=euljiro">을지로 맛집 ↗</Link><Link to="/guide?indoor=1">실내 여행 ↗</Link></div></div>
      </section>
      <section className="home-section home-preparation"><div><span className="page-eyebrow">EVERY GOOD JOURNEY STARTS HERE</span><h2>준비는 가볍게.<br />기대는 가득하게.</h2><p>체크리스트부터 예산까지, 나의 다음 여행을 위한 작은 노트.</p></div><Link to="/tools" className="travel-button">여행 준비 노트 열기 <span aria-hidden="true">↗</span></Link></section>
    </div>
  )
}
