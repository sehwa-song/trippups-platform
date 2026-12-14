import { useEffect, useState, useSyncExternalStore } from 'react'
import { destinationMapUrl, travelCategories } from '../features/travel/destinations'
import TravelSelect from '../components/ui/TravelSelect'
import { dayRouteUrl, naverPlaceUrl } from '../features/travel/mapLinks'
import { canVisitOn, dateForDay, type Recommendation, type TripDraft, type TripVisit } from '../features/trips/plans'
import { AddVisitCommand, ChangeVisitTimeCommand, MoveVisitCommand, RemoveVisitCommand, RenameTripCommand, type TripCommand } from '../features/trips/tripCommands'
import { TripEditor } from '../features/trips/tripEditor'

function TripDayEditor({ date, number, visits, recommendations, disabled, onCommand }: {
  date: string
  number: number
  visits: TripVisit[]
  recommendations: Recommendation[]
  disabled: boolean
  onCommand: (command: TripCommand) => boolean
}) {
  const [candidateId, setCandidateId] = useState('')
  const candidate = recommendations.find(({ place }) => place.id === candidateId)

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
                  if (time) onCommand(new ChangeVisitTimeCommand(number - 1, visit.place.id, time))
                }} />
            </label>
            <div className="trip-place">
              <p className="trip-category">{travelCategories[visit.place.category]}</p>
              <h4>{visit.place.name}</h4>
              {visit.place.address && <p>{visit.place.address}</p>}
              <p>{visit.reason}</p>
              <a className="travel-text-link" href={destinationMapUrl(visit.place)} target="_blank" rel="noreferrer">Google Maps에서 위치 보기</a>
              <a className="travel-text-link destination-naver" href={naverPlaceUrl(visit.place)} target="_blank" rel="noreferrer">네이버 지도 ↗</a>
            </div>
            <div className="trip-visit-actions">
              <button className="travel-button" type="button" disabled={index === 0}
                aria-label={`${visit.place.name} 앞 순서로 이동`} onClick={() => onCommand(new MoveVisitCommand(number - 1, visit.place.id, -1))}>위로</button>
              <button className="travel-button" type="button" disabled={index === visits.length - 1}
                aria-label={`${visit.place.name} 뒤 순서로 이동`} onClick={() => onCommand(new MoveVisitCommand(number - 1, visit.place.id, 1))}>아래로</button>
              <button className="travel-button" type="button" aria-label={`${visit.place.name} 일정에서 제거`}
                onClick={() => onCommand(new RemoveVisitCommand(number - 1, visit.place.id))}>제거</button>
            </div>
          </li>
        ))}
      </ol>
      {dayRouteUrl(visits) && <a className="travel-text-link trip-day-route" href={dayRouteUrl(visits)!} target="_blank" rel="noreferrer">{number}일 차 전체 동선 보기 ↗</a>}
      {recommendations.length > 0 && visits.length < 4 && (
        <div className="trip-add">
          <label>
            <span>{number}일 차에 추가할 장소</span>
            <TravelSelect label={`${number}일 차에 추가할 장소`} value={candidate ? candidateId : ''} onChange={setCandidateId} disabled={disabled} options={[{value:'',label:'추천 여행지 선택'},...recommendations.map(({place})=>({value:place.id,label:`${place.name} · ${travelCategories[place.category]}`}))]} />
          </label>
          <button className="travel-button" type="button" disabled={!candidate || disabled} onClick={() => {
            if (!candidate) return
            if (onCommand(new AddVisitCommand(number - 1, candidate))) setCandidateId('')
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
  const [editor] = useState(() => new TripEditor(draft))
  const snapshot = useSyncExternalStore(editor.subscribe, editor.getSnapshot)
  const [error, setError] = useState('')
  const current = snapshot.draft

  useEffect(() => {
    if (draft !== editor.getSnapshot().draft) {
      editor.reset(draft)
      setError('')
    }
  }, [draft, editor])

  function apply(action: () => void) {
    if (disabled) return false
    try {
      action()
      setError('')
      onChange(editor.getSnapshot().draft)
      return true
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '일정을 변경하지 못했습니다.')
      return false
    }
  }

  const visitIds = new Set(current.days.flatMap(({ visits }) => visits.map(({ place }) => place.id)))
  const available = recommendations.filter(({ place }) => !visitIds.has(place.id))

  return (
    <fieldset className="trip-schedule" disabled={disabled}>
      <div className="trip-actions" aria-label="일정 편집 이력">
        <button className="travel-button" type="button" disabled={!snapshot.canUndo} onClick={() => apply(() => editor.undo())}>실행 취소</button>
        <button className="travel-button" type="button" disabled={!snapshot.canRedo} onClick={() => apply(() => editor.redo())}>다시 실행</button>
        {snapshot.lastAction && <span role="status">{snapshot.lastAction}</span>}
      </div>
      {error && <p role="alert">{error}</p>}
      <label>
        <span>여행 이름</span>
        <input value={current.title} maxLength={80} onChange={(event) => apply(() => editor.execute(new RenameTripCommand(event.target.value)))} />
      </label>
      {current.days.map(({ visits }, index) => {
        const date = dateForDay(current.startDate, index)
        return <TripDayEditor key={date} date={date} number={index + 1} visits={visits} disabled={disabled}
          recommendations={available.filter((item) => canVisitOn(item, date))}
          onCommand={(command) => apply(() => editor.execute(command))} />
      })}
    </fieldset>
  )
}
