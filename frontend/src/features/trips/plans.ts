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

export type TripPlace = {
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
