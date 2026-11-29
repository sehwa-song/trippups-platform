import type { User } from 'firebase/auth'
import type { TravelCategory } from '../travel/destinations'

export const tripRegions = ['서울', '인천', '대전', '대구', '광주', '부산', '울산', '세종', '경기', '강원', '충북', '충남', '경북', '경남', '전북', '전남', '제주']
export const tripStyles = { relaxed: '여유롭게', balanced: '균형 있게', active: '활동적으로' }
export type TripStyle = keyof typeof tripStyles

export type TripSettings = {
  region: string
  startDate: string
  endDate: string
  budget: number
  style: TripStyle
}

type TripPlace = {
  id: string
  name: string
  region: string
  category: TravelCategory
  address: string
  latitude: number
  longitude: number
  eventStart: string | null
  eventEnd: string | null
}

export type Recommendation = { place: TripPlace; reason: string }
export type TripVisit = Recommendation & { time: string }
export type TripDay = { visits: TripVisit[] }
export type TripDraft = TripSettings & { title: string; days: TripDay[] }

const defaultVisitTimes = ['09:30', '12:30', '15:30', '17:30']
const dayMs = 86400000

export function dateForDay(startDate: string, offset: number) {
  return new Date(Date.parse(startDate) + offset * dayMs).toISOString().slice(0, 10)
}

export function dayCount({ startDate, endDate }: TripSettings) {
  return (Date.parse(endDate) - Date.parse(startDate)) / dayMs + 1
}

export function canVisitOn({ place }: Recommendation, date: string) {
  return place.eventStart === null || (place.eventEnd !== null && place.eventStart <= date && date <= place.eventEnd)
}

export function nextVisitTime(visits: TripVisit[]) {
  const last = visits.at(-1)?.time ?? ''
  return defaultVisitTimes.find((time) => time > last) ?? (last > '18:00' ? last : '18:00')
}

export async function requestTripPlan(
  user: User, settings: TripSettings, travelInterests: TravelCategory[], savedIds: string[], signal: AbortSignal,
): Promise<{ days: TripDay[]; recommendations: Recommendation[] }> {
  const token = await user.getIdToken()
  signal.throwIfAborted()
  const response = await fetch('/api/trips/plan', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...settings, travelInterests, savedIds }),
    signal,
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    if (response.status === 401) throw new Error('로그인 상태를 확인한 후 다시 시도해 주세요.')
    throw new Error(typeof error?.detail === 'string' ? error.detail : '여행 일정을 생성하지 못했습니다. 날짜와 입력값을 확인해 주세요.')
  }
  return response.json()
}
