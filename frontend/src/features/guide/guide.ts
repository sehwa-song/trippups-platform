import data from './legacyGuide.json' with { type: 'json' }

export const guideAreas: Record<string, string> = { euljiro: '을지로', myeongdong: '명동', namdaemun: '남대문', sinchon: '신촌', hongdae: '연남·홍대', chuncheon: '춘천', nami: '남이섬' }
export type GuidePlace = typeof data.places[number]
export type GuideCourse = typeof data.courses[number]
export const guidePlaces = [...data.places].sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)))
export const guideCourses = data.courses
export type GuideFilters = { query: string; area: string; kind: string; indoor: boolean; solo: boolean; vegetarian: boolean; savedOnly: boolean }
export function filterGuide(places: GuidePlace[], filters: GuideFilters, saved: string[]) {
  const terms = filters.query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean)
  return places.filter(place => (!filters.area || place.area === filters.area) && (!filters.kind || place.kind === filters.kind)
    && (!filters.indoor || place.indoor === true) && (!filters.solo || place.solo === true) && (!filters.vegetarian || place.vegetarian === true)
    && (!filters.savedOnly || saved.includes(place.id))
    && terms.every(term => `${place.name} ${place.englishName} ${place.address} ${guideAreas[place.area]}`.toLocaleLowerCase().includes(term)))
}
export function readGuideSaved(value: string | null) {
  if (!value) return []
  const parsed: unknown = JSON.parse(value)
  if (!Array.isArray(parsed) || parsed.some(id => typeof id !== 'string')) throw new Error('저장한 장소를 읽을 수 없습니다.')
  return [...new Set(parsed)].filter(id => guidePlaces.some(place => place.id === id))
}
export function guideMapLinks(place: Pick<GuidePlace, 'name' | 'latitude' | 'longitude'>) {
  const query = `${place.latitude},${place.longitude}`
  return {
    google: `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query })}`,
    naver: `https://map.naver.com/?${new URLSearchParams({ lat: String(place.latitude), lng: String(place.longitude), title: place.name })}`,
  }
}
export function courseMapUrl(course: GuideCourse) {
  const stops = course.placeIds.map(id => guidePlaces.find(place => place.id === id)!).filter(Boolean)
  if (stops.length < 2) return null
  const coordinates = (place: GuidePlace) => `${place.latitude},${place.longitude}`
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', origin: coordinates(stops[0]), destination: coordinates(stops.at(-1)!), waypoints: stops.slice(1, -1).map(coordinates).join('|'), travelmode: 'walking' })}`
}
