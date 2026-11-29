import { useState } from 'react'
import { destinationMapUrl, travelCategories } from '../features/travel/destinations'
import { canVisitOn, dateForDay, nextVisitTime, type Recommendation, type TripDraft, type TripVisit } from '../features/trips/plans'

function TripDayEditor({ date, number, visits, recommendations, disabled, onChange }: {
  date: string
  number: number
  visits: TripVisit[]
  recommendations: Recommendation[]
  disabled: boolean
  onChange: (visits: TripVisit[]) => void
}) {
  const [candidateId, setCandidateId] = useState('')
  const candidate = recommendations.find(({ place }) => place.id === candidateId)

  function move(from: number, to: number) {
    const reordered = [...visits]
    const [visit] = reordered.splice(from, 1)
    reordered.splice(to, 0, visit)
    onChange(reordered.map((item, index) => ({ ...item, time: visits[index].time })))
  }

  return (
    <section className="trip-day">
      <h3>{number}일 차 <time dateTime={date}>{date}</time></h3>
      {visits.length === 0 && <p>이 날짜에 방문할 장소를 추가해 주세요.</p>}
      <ol className="trip-visits">
        {visits.map((visit, index) => (
          <li key={visit.place.id}>
            <label className="trip-time">
              <span>추천 방문</span>
              <input aria-label={`${visit.place.name} 방문 시각`} type="time" value={visit.time}
                onChange={(event) => {
                  const time = event.target.value
                  if (time) onChange(visits.map((item, position) => position === index ? { ...item, time } : item))
                }} />
            </label>
            <div className="trip-place">
              <p className="trip-category">{travelCategories[visit.place.category]}</p>
              <h4>{visit.place.name}</h4>
              {visit.place.address && <p>{visit.place.address}</p>}
              <p>{visit.reason}</p>
              <a className="travel-text-link" href={destinationMapUrl(visit.place)} target="_blank" rel="noreferrer">Google Maps에서 위치 보기</a>
            </div>
            <div className="trip-visit-actions">
              <button className="travel-button" type="button" disabled={index === 0}
                aria-label={`${visit.place.name} 앞 순서로 이동`} onClick={() => move(index, index - 1)}>위로</button>
              <button className="travel-button" type="button" disabled={index === visits.length - 1}
                aria-label={`${visit.place.name} 뒤 순서로 이동`} onClick={() => move(index, index + 1)}>아래로</button>
              <button className="travel-button" type="button" aria-label={`${visit.place.name} 일정에서 제거`}
                onClick={() => onChange(visits.filter((_, position) => position !== index))}>제거</button>
            </div>
          </li>
        ))}
      </ol>
      {recommendations.length > 0 && visits.length < 4 && (
        <div className="trip-add">
          <label>
            <span>{number}일 차에 추가할 장소</span>
            <select value={candidate ? candidateId : ''} onChange={(event) => setCandidateId(event.target.value)}>
              <option value="">추천 여행지 선택</option>
              {recommendations.map(({ place }) => <option key={place.id} value={place.id}>{place.name} · {travelCategories[place.category]}</option>)}
            </select>
          </label>
          <button className="travel-button" type="button" disabled={!candidate || disabled} onClick={() => {
            if (!candidate) return
            onChange([...visits, { ...candidate, time: nextVisitTime(visits) }])
            setCandidateId('')
          }}>장소 추가</button>
        </div>
      )}
    </section>
  )
}

export default function TripSchedule({ draft, recommendations, disabled, onChange }: {
  draft: TripDraft
  recommendations: Recommendation[]
  disabled: boolean
  onChange: (draft: TripDraft) => void
}) {
  const visitIds = new Set(draft.days.flatMap(({ visits }) => visits.map(({ place }) => place.id)))
  const available = recommendations.filter(({ place }) => !visitIds.has(place.id))

  return (
    <fieldset className="trip-schedule" disabled={disabled}>
      <label>
        <span>여행 이름</span>
        <input value={draft.title} maxLength={80} onChange={(event) => onChange({ ...draft, title: event.target.value })} />
      </label>
      {draft.days.map(({ visits }, index) => {
        const date = dateForDay(draft.startDate, index)
        return <TripDayEditor key={date} date={date} number={index + 1} visits={visits} disabled={disabled}
          recommendations={available.filter((item) => canVisitOn(item, date))}
          onChange={(next) => onChange({ ...draft, days: draft.days.map((day, dayIndex) => dayIndex === index ? { visits: next } : day) })} />
      })}
    </fieldset>
  )
}
