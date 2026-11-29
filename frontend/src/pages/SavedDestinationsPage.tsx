import { useState } from 'react'
import { Link } from 'react-router-dom'
import { categoryOptions, travelCategories } from '../features/travel/destinations'
import { removeSavedDestination, useTravelChoices, type TravelChoice } from '../features/travel/choices'
import { useAuth } from '../features/auth/AuthProvider'
import DestinationContent from '../features/travel/DestinationContent'
import './TravelPages.css'

function SavedDestinations({ uid, choices }: { uid: string; choices: TravelChoice[] }) {
  const [category, setCategory] = useState('')
  const [region, setRegion] = useState('')
  const [removing, setRemoving] = useState<string | null>(null)
  const [error, setError] = useState('')
  const saved = choices.filter(({ decision }) => decision === 'interested')
    .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0))
  const regions = [...new Set(saved.map(({ destination }) => destination.region))].sort((a, b) => a.localeCompare(b, 'ko'))
  const activeRegion = regions.includes(region) ? region : ''
  const filtered = saved.filter(({ destination }) => (!category || destination.category === category) && (!activeRegion || destination.region === activeRegion))

  async function remove(id: string) {
    if (removing) return
    setRemoving(id)
    setError('')
    try {
      await removeSavedDestination(uid, id)
    } catch {
      setError('관심 여행지를 제거하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setRemoving(null)
    }
  }

  if (!saved.length) return <p className="travel-state" role="status">저장된 관심 여행지가 없습니다. 스와이프에서 마음에 드는 여행지를 찾아보세요.</p>

  return (
    <>
      <div className="travel-saved-filters">
        <label>카테고리
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">전체 카테고리</option>
            {categoryOptions.map((value) => <option key={value} value={value}>{travelCategories[value]}</option>)}
          </select>
        </label>
        <label>지역
          <select value={activeRegion} onChange={(event) => setRegion(event.target.value)}>
            <option value="">전체 지역</option>
            {regions.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <p role="status">관심 여행지 {filtered.length}곳</p>
      </div>
      {error && <p className="travel-state" role="alert">{error}</p>}
      {!filtered.length && <p className="travel-state" role="status">선택한 조건에 해당하는 관심 여행지가 없습니다.</p>}
      <div className="travel-saved-grid">
        {filtered.map(({ destination, description }) => (
          <article key={destination.id} className="travel-card saved-card">
            <DestinationContent destination={destination} description={description} />
            <button className="travel-button saved-remove" type="button" disabled={Boolean(removing)} onClick={() => void remove(destination.id)} aria-label={`${destination.name} 관심 여행지에서 제거`}>
              {removing === destination.id ? '제거 중' : '관심 여행지에서 제거'}
            </button>
          </article>
        ))}
      </div>
    </>
  )
}

export default function SavedDestinationsPage() {
  const { user } = useAuth()
  const { choices, loading, error } = useTravelChoices(user?.uid)

  return (
    <section className="travel-page" aria-labelledby="saved-title">
      <div className="travel-shell">
        <header className="travel-heading">
          <div>
            <h1 id="saved-title">관심 여행지</h1>
            <p>스와이프에서 저장한 여행지를 지역이나 카테고리별로 볼 수 있습니다.</p>
          </div>
          <Link className="travel-button" to="/swipe">스와이프 계속하기</Link>
        </header>
        {user === null && <p className="travel-state"><Link className="travel-text-link" to="/login">로그인</Link>하면 계정에 저장된 여행지를 볼 수 있습니다.</p>}
        {(user === undefined || loading) && <p className="travel-state" role="status">관심 여행지를 불러오는 중입니다.</p>}
        {error && <p className="travel-state" role="alert">관심 여행지를 불러오지 못했습니다. 설정과 연결 상태를 확인해 주세요.</p>}
        {user && !loading && !error && <SavedDestinations key={user.uid} uid={user.uid} choices={choices} />}
      </div>
    </section>
  )
}
