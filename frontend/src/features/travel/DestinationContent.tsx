import { useState } from 'react'
import { destinationMapUrl, travelCategories, type Destination } from './destinations'
import { naverPlaceUrl } from './mapLinks'

export default function DestinationContent({ destination, description, loading = false }: { destination: Destination; description: string; loading?: boolean }) {
  const [imageFailed, setImageFailed] = useState(false)
  return (
    <>
      <div className="travel-card-media">
        {destination.imageUrl && !imageFailed ? (
          <>
            <img src={destination.imageUrl} alt={destination.name} draggable={false} onError={() => setImageFailed(true)} />
            <span className="travel-photo-credit">사진 · 한국관광공사 · {destination.imageLicense}</span>
          </>
        ) : <span className="travel-photo-placeholder">제공 사진 없음</span>}
      </div>
      <div className="travel-card-body">
        <p className="travel-card-location">{destination.region} · {travelCategories[destination.category]}</p>
        <h2>{destination.name}</h2>
        <p className="travel-card-description">{description || (loading ? '여행지 소개를 불러오는 중입니다.' : '등록된 여행지 소개를 확인할 수 없습니다.')}</p>
        <ul className="travel-tags" aria-label="여행지 태그">
          {destination.tags.map((tag) => <li key={tag}>{tag}</li>)}
        </ul>
        <p className="travel-card-address">{destination.address || '상세 주소 미등록'}</p>
        <a className="travel-text-link" href={destinationMapUrl(destination)} target="_blank" rel="noopener noreferrer">Google Maps에서 위치 보기</a>
        <a className="travel-text-link destination-naver" href={naverPlaceUrl(destination)} target="_blank" rel="noopener noreferrer">네이버 지도에서 보기 ↗</a>
      </div>
    </>
  )
}
