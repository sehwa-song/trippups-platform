import type { TravelCategory } from '../travel/destinations'
import { dateForDay, type Recommendation, type TripDay, type TripSettings } from './plans'
import { TripDraftBuilder, validateTripDraft } from './tripDraftBuilder'

export type TokenProvider = { getIdToken(): Promise<string> }
export type PlanInput = { settings: TripSettings; travelInterests: TravelCategory[]; savedIds: string[] }
export type PlanResult = { days: TripDay[]; recommendations: Recommendation[] }
export interface PlanGateway {
  plan(user: TokenProvider, input: PlanInput, signal: AbortSignal): Promise<PlanResult>
}

// Adapter: Firebase 토큰 + HTTP/JSON 형식을 애플리케이션의 PlanGateway로 변환합니다.
export class HttpPlanAdapter implements PlanGateway {
  #fetch: typeof fetch

  constructor(fetcher: typeof fetch = fetch) { this.#fetch = fetcher.bind(globalThis) }

  async plan(user: TokenProvider, input: PlanInput, signal: AbortSignal): Promise<PlanResult> {
    signal.throwIfAborted()
    const token = await user.getIdToken()
    signal.throwIfAborted()
    const response = await this.#fetch('/api/trips/plan', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input.settings, travelInterests: input.travelInterests, savedIds: input.savedIds }),
      signal,
    })
    signal.throwIfAborted()
    if (!response.ok) {
      const error = await response.json().catch(() => null)
      if (response.status === 401) throw new Error('로그인 상태를 확인한 후 다시 시도해 주세요.')
      throw new Error(typeof error?.detail === 'string' ? error.detail : '여행 일정을 생성하지 못했습니다. 날짜와 입력값을 확인해 주세요.')
    }
    const data: unknown = await response.json()
    signal.throwIfAborted()
    return this.#readResult(data, input.settings)
  }

  #readResult(value: unknown, settings: TripSettings): PlanResult {
    try {
      if (!value || typeof value !== 'object' || !('days' in value) || !('recommendations' in value)
        || !Array.isArray(value.days) || !Array.isArray(value.recommendations)) throw new Error()
      const result = value as PlanResult
      new TripDraftBuilder(settings).withDays(result.days).build()
      const ids = new Set<string>()
      for (const item of result.recommendations) {
        // 축제 후보는 여행 기간 중 방문 가능한 날에 배치하여 동일 규칙으로 검증합니다.
        const index = item?.place?.eventStart && item.place.eventStart > settings.startDate
          ? Math.round((Date.parse(item.place.eventStart) - Date.parse(settings.startDate)) / 86400000) : 0
        const days = result.days.map(() => ({ visits: [] as (Recommendation & { time: string })[] }))
        if (!days[index] || dateForDay(settings.startDate, index) > settings.endDate) throw new Error()
        days[index].visits.push({ ...item, time: '09:30' })
        validateTripDraft({ ...settings, title: '후보 검증', days })
        if (ids.has(item.place.id)) throw new Error()
        ids.add(item.place.id)
      }
      return structuredClone(result)
    } catch {
      throw new Error('여행 일정 응답 형식이 올바르지 않습니다. 다시 시도해 주세요.')
    }
  }
}
