import type { Destination, TravelCategory } from './destinations'

export type DestinationPage = { items: Destination[]; nextPage: number | null }
export type DestinationDescription = { description: string }
export interface DestinationGateway {
  list(page: number, categories: readonly TravelCategory[], signal: AbortSignal): Promise<DestinationPage>
  describe(id: string, signal: AbortSignal): Promise<DestinationDescription>
}

export class HttpDestinationGateway implements DestinationGateway {
  async #get<T>(url: string, signal: AbortSignal): Promise<T> {
    const response = await fetch(url, { signal })
    if (!response.ok) {
      const error = await response.json().catch(() => null)
      throw new Error(typeof error?.detail === 'string' ? error.detail : '여행지 정보를 불러오지 못했습니다.')
    }
    return response.json()
  }

  list(page: number, categories: readonly TravelCategory[], signal: AbortSignal) {
    const query = new URLSearchParams({ page: String(page) })
    categories.forEach((category) => query.append('category', category))
    return this.#get<DestinationPage>(`/api/destinations?${query}`, signal)
  }

  describe(id: string, signal: AbortSignal) {
    return this.#get<DestinationDescription>(`/api/destinations/${encodeURIComponent(id)}`, signal)
  }
}

// Proxy: 동일한 인터페이스로 공개 여행지 설명의 실제 HTTP 접근 여부를 제어합니다.
export class CachedDestinationGateway implements DestinationGateway {
  #source: DestinationGateway
  #cache = new Map<string, { value: DestinationDescription; expiresAt: number }>()
  #now: () => number
  #ttl: number
  #capacity: number

  constructor(source: DestinationGateway, ttl = 300_000, capacity = 100, now = Date.now) {
    if (ttl <= 0 || !Number.isFinite(ttl) || !Number.isInteger(capacity) || capacity < 1) throw new Error('Invalid cache limits')
    this.#source = source
    this.#ttl = ttl
    this.#capacity = capacity
    this.#now = now
  }

  list(page: number, categories: readonly TravelCategory[], signal: AbortSignal) {
    return this.#source.list(page, categories, signal)
  }

  async describe(id: string, signal: AbortSignal) {
    signal.throwIfAborted()
    const cached = this.#cache.get(id)
    if (cached && cached.expiresAt > this.#now()) return { ...cached.value }
    this.#cache.delete(id)
    const value = await this.#source.describe(id, signal)
    signal.throwIfAborted()
    if (typeof value?.description !== 'string') throw new Error('여행지 설명 형식이 올바르지 않습니다.')
    if (this.#cache.size >= this.#capacity) this.#cache.delete(this.#cache.keys().next().value!)
    this.#cache.set(id, { value: { ...value }, expiresAt: this.#now() + this.#ttl })
    return { ...value }
  }
}
