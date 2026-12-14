import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import TripSchedule from '../src/pages/TripSchedule'
import type { TripDraft } from '../src/features/trips/plans'
import '../src/styles.css'
import '../src/pages/TravelPages.css'
import '../src/pages/MyTripPage.css'
import '../src/theme.css'

const place = (id: string, name: string) => ({ place: { id, name, region: '서울', category: 'culture' as const,
  address: '서울 종로구', latitude: 37.58, longitude: 126.98, eventStart: null, eventEnd: null }, reason: '관심 카테고리 여행지' })
const first = place('1', '경복궁'), second = place('2', '국립민속박물관'), third = place('3', '북촌한옥마을')
const initial = (): TripDraft => ({ region: '서울', startDate: '2026-12-13', endDate: '2026-12-14',
  budget: 200000, style: 'balanced', title: '서울 문화 여행',
  days: [{ visits: [{ ...first, time: '09:30' }, { ...second, time: '12:30' }] }, { visits: [] }] })

function Preview() {
  const [draft, setDraft] = useState(initial)
  const [disabled, setDisabled] = useState(false)
  return <main className="travel-page"><section className="travel-shell trip-panel">
    <h1>일정 편집 컴포넌트 검증</h1><p>샘플 데이터로만 동작하는 개발용 화면입니다.</p>
    <div className="trip-actions">
      <button type="button" className="travel-button" onClick={() => setDraft({ ...initial(), title: '다른 여행' })}>다른 일정 열기</button>
      <button type="button" className="travel-button" onClick={() => setDisabled(!disabled)}>처리 중 상태 전환</button>
    </div>
    <TripSchedule draft={draft} recommendations={[first, second, third]} disabled={disabled} onChange={setDraft} />
    <output id="fixture-state" hidden>{JSON.stringify(draft)}</output>
  </section></main>
}

createRoot(document.getElementById('root')!).render(<Preview />)
