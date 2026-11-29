import { regions, type RegionId } from './regions'

export type Festival = {
  name: string | null
  place: string | null
  address: string | null
  startDate: string
  endDate: string
  status: 'ongoing' | 'upcoming'
  latitude?: unknown
  longitude?: unknown
  placeId?: unknown
}

const administrativeNames: Record<RegionId, readonly string[]> = {
  seoul: ['서울', '서울시', '서울특별시'],
  capital: ['경기', '경기도', '인천', '인천시', '인천광역시'],
  gangwon: ['강원', '강원도', '강원특별자치도'],
  chungcheong: ['충청', '충남', '충북', '충청남도', '충청북도', '대전', '대전시', '대전광역시', '세종', '세종시', '세종특별자치시'],
  jeolla: ['전라', '전남', '전북', '전라남도', '전라북도', '전북특별자치도', '광주', '광주광역시', '전남광주통합특별시'],
  gyeongsang: ['경상', '경남', '경북', '경상남도', '경상북도', '대구', '대구시', '대구광역시', '울산', '울산시', '울산광역시'],
  busan: ['부산', '부산시', '부산광역시'],
  jeju: ['제주', '제주도', '제주시', '제주특별자치도'],
}

const regionByAdministrativeName = new Map(
  regions.flatMap(({ id }) => administrativeNames[id].map((name) => [name, id] as const)),
)
const regionByLocalName = new Map(
  regions.flatMap(({ id, aliases, attractions }) =>
    [...aliases, ...attractions.flatMap(({ name, location }) => [name.replace(/\s/g, ''), location])]
      .map((name) => [name, id] as const),
  ),
)

function findFestivalRegion(location: string | null): RegionId | undefined {
  const parts = location?.match(/[가-힣]+/g) ?? []

  for (const part of parts) {
    const region = regionByAdministrativeName.get(part)
    if (region) return region
  }

  for (const part of parts) {
    // '광주시'는 경기도의 시를 가리키므로 광주광역시의 별칭으로 처리하지 않습니다.
    if (part === '광주시') return 'capital'
    const shortName = part.replace(/(?:해수욕장|해변|광장|시청|군청|시|군)$/, '')
    const region = regionByLocalName.get(part) ?? regionByAdministrativeName.get(shortName) ?? regionByLocalName.get(shortName)
    if (region) return region
  }
}

export function festivalsForRegion(festivals: readonly Festival[], region: RegionId) {
  return festivals.filter(({ address, place }) => (findFestivalRegion(address) ?? findFestivalRegion(place)) === region)
}

export type FestivalRegion = RegionId | 'all'

export type FestivalFilters = {
  query: string
  status: Festival['status'] | 'all'
  month: number
}

export const defaultFestivalFilters: FestivalFilters = { query: '', status: 'all', month: 0 }

function normalizeSearch(value: string | null) {
  return (value ?? '').toLowerCase().replace(/\s+/g, '')
}

function startDateOrder(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return year * 10000 + month * 100 + day
}

function overlapsMonth({ startDate, endDate }: Festival, targetMonth: number) {
  const [startYear, startMonth] = startDate.split('-').map(Number)
  const [endYear, endMonth] = endDate.split('-').map(Number)
  const monthsUntilTarget = (targetMonth - startMonth + 12) % 12
  const monthsSpanned = (endYear - startYear) * 12 + endMonth - startMonth
  return monthsUntilTarget <= monthsSpanned
}

export function filterFestivals(festivals: readonly Festival[], region: FestivalRegion, { query, status, month }: FestivalFilters) {
  const search = normalizeSearch(query)
  const regionalFestivals = region === 'all' ? festivals : festivalsForRegion(festivals, region)

  return regionalFestivals.filter((festival) => (
    (status === 'all' || festival.status === status)
    && (!month || overlapsMonth(festival, month))
    && (!search || [festival.name, festival.place, festival.address].some((value) => normalizeSearch(value).includes(search)))
  )).sort((a, b) => startDateOrder(a.startDate) - startDateOrder(b.startDate))
}

function isFestival(value: unknown): value is Festival {
  if (!value || typeof value !== 'object') return false
  const { name, place, address, startDate, endDate, status } = value as Record<string, unknown>
  return [name, place, address].every((field) => field === null || typeof field === 'string')
    && [startDate, endDate].every((date) => typeof date === 'string' && /^\d{4}-\d{1,2}-\d{1,2}$/.test(date))
    && (status === 'ongoing' || status === 'upcoming')
}

export function readFestivals(payload: unknown): Festival[] {
  if (!Array.isArray(payload) || !payload.every(isFestival)) throw new Error('Invalid festival response')
  return payload
}

export function formatFestivalDate(value: string) {
  return value.split('-').map((part) => Number(part)).join('. ')
}

function parseCoordinate(value: unknown): number {
  if (typeof value === 'number') return value
  if (typeof value === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())) {
    return Number(value)
  }
  return NaN
}

export function festivalPosition(festival: Festival) {
  const lat = parseCoordinate(festival.latitude)
  const lng = parseCoordinate(festival.longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  if (lat === 0 && lng === 0) return null
  return { lat, lng }
}

export function festivalMapsUrl(festival: Festival): string | null {
  const position = festivalPosition(festival)
  const query = position
    ? `${position.lat},${position.lng}`
    : [festival.place?.trim() || festival.name?.trim(), festival.address?.trim()].filter(Boolean).join(', ')
  if (!query) return null

  const url = new URL('https://www.google.com/maps/search/')
  url.searchParams.set('api', '1')
  url.searchParams.set('query', query)
  const placeId = typeof festival.placeId === 'string' ? festival.placeId.trim() : ''
  if (placeId) url.searchParams.set('query_place_id', placeId)
  return url.toString()
}
