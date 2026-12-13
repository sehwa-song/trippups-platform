import { canVisitOn, dateForDay, dayCount, tripRegions, tripStyles, type TripDay, type TripDraft, type TripSettings } from './plans'
import { categoryOptions } from '../travel/destinations'

export function isTripDate(value: string) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && dateForDay(value, 0) === value
    && value >= '2000-01-01' && value <= '2100-12-31'
}

export function validateTripSettings(settings: TripSettings) {
  const count = dayCount(settings)
  if (!isTripDate(settings.startDate) || !isTripDate(settings.endDate)
    || !Number.isInteger(count) || count < 1 || count > 7) {
    throw new Error('시작일과 종료일을 확인해 주세요. 최대 7일 일정을 만들 수 있습니다.')
  }
  if (!tripRegions.includes(settings.region) || !Object.hasOwn(tripStyles, settings.style)) {
    throw new Error('지원하는 여행 지역과 스타일을 선택해 주세요.')
  }
  if (!Number.isInteger(settings.budget) || settings.budget < 0 || settings.budget > 100_000_000) {
    throw new Error('예산은 0원 이상 1억 원 이하의 정수로 입력해 주세요.')
  }
}

// Builder, Command, API Adapter, 저장 경계가 같은 도메인 규칙을 사용합니다.
export function validateTripDraft(draft: TripDraft, allowEmptyTitle = false) {
  validateTripSettings(draft)
  if (typeof draft.title !== 'string' || draft.title.length > 80 || (!allowEmptyTitle && !draft.title.trim())) {
    throw new Error('여행 이름은 1~80자로 입력해 주세요.')
  }
  if (!Array.isArray(draft.days) || draft.days.length !== dayCount(draft)) {
    throw new Error('여행 기간과 날짜별 일정 수가 일치하지 않습니다.')
  }
  const seen = new Set<string>()
  draft.days.forEach((day, index) => {
    if (!Array.isArray(day?.visits) || day.visits.length > 4) throw new Error('하루에 최대 4곳까지 방문할 수 있습니다.')
    day.visits.forEach((visit) => {
      const place = visit?.place
      if (!place || typeof place.id !== 'string' || !/^[0-9]{1,24}$/.test(place.id)
        || typeof place.name !== 'string' || !place.name.trim() || place.name.length > 500
        || typeof place.address !== 'string' || place.address.length > 1000
        || !categoryOptions.includes(place.category) || place.region !== draft.region
        || !Number.isFinite(place.latitude) || Math.abs(place.latitude) > 90
        || !Number.isFinite(place.longitude) || Math.abs(place.longitude) > 180
        || (place.latitude === 0 && place.longitude === 0)
        || typeof visit.reason !== 'string' || typeof visit.time !== 'string'
        || !/^([01]\d|2[0-3]):[0-5]\d$/.test(visit.time)) {
        throw new Error('여행지 정보 또는 방문 시각이 올바르지 않습니다.')
      }
      if (seen.has(place.id)) throw new Error('같은 여행지를 일정에 중복해서 추가할 수 없습니다.')
      seen.add(place.id)
      if (place.category === 'festival'
        ? !isTripDate(place.eventStart!) || !isTripDate(place.eventEnd!) || !canVisitOn(visit, dateForDay(draft.startDate, index))
        : place.eventStart !== null || place.eventEnd !== null) {
        throw new Error('축제 개최 기간에 맞는 방문일을 선택해 주세요.')
      }
    })
  })
}

// Builder: 설정 → 제목 → 날짜별 일정 조립 후 검증된 독립 객체를 반환합니다.
export class TripDraftBuilder {
  #settings: TripSettings
  #title: string
  #days: TripDay[] | undefined

  constructor(settings: TripSettings) {
    validateTripSettings(settings)
    this.#settings = { ...settings }
    this.#title = `${settings.region} ${dayCount(settings)}일 여행`
  }

  withTitle(title: string | undefined) {
    if (title !== undefined) this.#title = title
    return this
  }

  withDays(days: TripDay[]) {
    this.#days = structuredClone(days)
    return this
  }

  build(): TripDraft {
    if (!this.#days) throw new Error('날짜별 일정을 먼저 구성해 주세요.')
    const draft = { ...this.#settings, title: this.#title, days: structuredClone(this.#days) }
    validateTripDraft(draft)
    return draft
  }
}
