import { regions, type RegionId } from './regions'

export type Festival = {
  name: string | null
  place: string | null
  address: string | null
  startDate: string
  endDate: string
  status: 'ongoing' | 'upcoming'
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
