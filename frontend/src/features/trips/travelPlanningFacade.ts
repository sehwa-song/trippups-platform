import type { TravelCategory } from '../travel/destinations'
import type { TravelChoice } from '../travel/choices'
import { HttpPlanAdapter, type PlanGateway, type TokenProvider } from './planGateway'
import type { TripSettings } from './plans'
import { TripDraftBuilder, validateTripSettings } from './tripDraftBuilder'

// Facade: 화면은 개인화 자료 선택, API 인증/변환, 초안 조립의 세부 순서를 알 필요가 없습니다.
export class TravelPlanningFacade {
  #gateway: PlanGateway
  constructor(gateway: PlanGateway = new HttpPlanAdapter()) { this.#gateway = gateway }

  async prepare(user: TokenProvider, settings: TripSettings, interests: TravelCategory[], choices: TravelChoice[],
    signal: AbortSignal, title?: string) {
    validateTripSettings(settings)
    signal.throwIfAborted()
    const savedIds = [...new Set(choices
      .filter(({ decision, destination }) => decision === 'interested' && destination.region === settings.region)
      .sort((first, second) => (second.updatedAt?.toMillis() ?? 0) - (first.updatedAt?.toMillis() ?? 0))
      .map(({ destination }) => destination.id))].slice(0, 12)
    const result = await this.#gateway.plan(user, { settings, travelInterests: [...interests], savedIds }, signal)
    signal.throwIfAborted()
    const draft = result.days.some(({ visits }) => visits.length)
      ? new TripDraftBuilder(settings).withTitle(title?.trim() || undefined).withDays(result.days).build() : null
    return { recommendations: result.recommendations, draft }
  }
}

export const travelPlanning = new TravelPlanningFacade()
