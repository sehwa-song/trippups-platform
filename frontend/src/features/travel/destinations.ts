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

type DestinationPage = { items: Destination[]; nextPage: number | null }

async function fetchTourism<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new Error(typeof error?.detail === 'string' ? error.detail : '여행지 정보를 불러오지 못했습니다.')
  }
  return response.json()
}

export function listDestinations(page: number, categories: readonly TravelCategory[], signal: AbortSignal) {
  const query = new URLSearchParams({ page: String(page) })
  categories.forEach((category) => query.append('category', category))
  return fetchTourism<DestinationPage>(`/api/destinations?${query}`, signal)
}

export function describeDestination(id: string, signal: AbortSignal) {
  return fetchTourism<{ description: string }>(`/api/destinations/${encodeURIComponent(id)}`, signal)
}

export function destinationMapUrl(destination: Pick<Destination, 'latitude' | 'longitude' | 'address' | 'name'>) {
  const { latitude, longitude, address, name } = destination
  const query = latitude != null && longitude != null ? `${latitude},${longitude}` : address || name
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query })}`
}
