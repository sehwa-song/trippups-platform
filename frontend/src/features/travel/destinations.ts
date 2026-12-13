import { CachedDestinationGateway, HttpDestinationGateway } from './destinationGateway'

export const travelCategories = {
  nature: '자연·관광 명소',
  culture: '역사·문화',
  food: '음식·맛집',
  festival: '축제·행사',
  activity: '액티비티·체험',
  local: '지역 명소',
} as const

export type TravelCategory = keyof typeof travelCategories
export const categoryOptions = Object.keys(travelCategories) as TravelCategory[]

export type Destination = {
  id: string
  name: string
  category: TravelCategory
  region: string
  address: string
  imageUrl: string
  imageLicense: string
  latitude: number | null
  longitude: number | null
  tags: string[]
}

const destinationGateway = new CachedDestinationGateway(new HttpDestinationGateway())

export function listDestinations(page: number, categories: readonly TravelCategory[], signal: AbortSignal) {
  return destinationGateway.list(page, categories, signal)
}

export function describeDestination(id: string, signal: AbortSignal) {
  return destinationGateway.describe(id, signal)
}

export function destinationMapUrl(destination: Pick<Destination, 'latitude' | 'longitude' | 'address' | 'name'>) {
  const { latitude, longitude, address, name } = destination
  const query = latitude != null && longitude != null ? `${latitude},${longitude}` : address || name
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query })}`
}
