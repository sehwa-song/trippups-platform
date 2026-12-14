import { Link } from 'react-router-dom'
import './TravelPages.css'

export default function NotFoundPage() {
  return <section className="travel-page"><div className="travel-shell empty-page">
    <span className="page-eyebrow">A SMALL DETOUR</span><h1>잠깐, 다른 길로 왔네요.</h1>
    <p>찾으시는 페이지가 없거나 주소가 바뀌었어요. 새로운 여행지를 찾아볼까요?</p>
    <div className="trip-actions"><Link className="travel-button travel-button-primary" to="/discover">여행지 둘러보기</Link><Link className="travel-button" to="/">홈으로 돌아가기</Link></div>
  </div></section>
}
