import type { TripVisit } from '../trips/plans'

export function naverPlaceUrl(place: { name: string; latitude: number | null; longitude: number | null; address?: string }) {
  if (place.latitude === null || place.longitude === null) return `https://map.naver.com/p/search/${encodeURIComponent(place.address || place.name)}`
  return `https://map.naver.com/?${new URLSearchParams({ lat: String(place.latitude), lng: String(place.longitude), title: place.name })}`
}
export function dayRouteUrl(visits: TripVisit[]) {
  if (visits.length < 2) return null
  const point = ({ place }: TripVisit) => `${place.latitude},${place.longitude}`
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', origin: point(visits[0]), destination: point(visits.at(-1)!), ...(visits.length > 2 ? {waypoints: visits.slice(1,-1).map(point).join('|')} : {}), travelmode: 'walking' })}`
}
