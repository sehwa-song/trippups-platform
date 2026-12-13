import { nextVisitTime, type Recommendation, type TripDraft, type TripVisit } from './plans'

export interface TripCommand {
  readonly label: string
  execute(draft: TripDraft): TripDraft
}

function changeDay(draft: TripDraft, index: number, update: (visits: TripVisit[]) => TripVisit[]): TripDraft {
  if (!Number.isInteger(index) || !draft.days[index]) throw new Error('편집할 날짜를 찾지 못했습니다.')
  return { ...draft, days: draft.days.map((day, position) => position === index ? { visits: update(day.visits) } : day) }
}

function visitIndex(visits: TripVisit[], id: string) {
  const index = visits.findIndex(({ place }) => place.id === id)
  if (index < 0) throw new Error('편집할 여행지를 찾지 못했습니다.')
  return index
}

// Command: 화면 이벤트를 재사용 가능한 요청 객체로 바꾸고 수신자인 TripDocument에 전달합니다.
export class RenameTripCommand implements TripCommand {
  readonly label = '여행 이름 변경'
  #title: string
  constructor(title: string) { this.#title = title }
  execute(draft: TripDraft) { return { ...draft, title: this.#title } }
}

export class AddVisitCommand implements TripCommand {
  readonly label = '장소 추가'
  #day: number
  #candidate: Recommendation
  constructor(day: number, candidate: Recommendation) { this.#day = day; this.#candidate = structuredClone(candidate) }
  execute(draft: TripDraft) {
    return changeDay(draft, this.#day, (visits) => [...visits, { ...structuredClone(this.#candidate), time: nextVisitTime(visits) }])
  }
}

export class RemoveVisitCommand implements TripCommand {
  readonly label = '장소 제거'
  #day: number
  #id: string
  constructor(day: number, id: string) { this.#day = day; this.#id = id }
  execute(draft: TripDraft) {
    return changeDay(draft, this.#day, (visits) => {
      const index = visitIndex(visits, this.#id)
      return visits.filter((_, position) => position !== index)
    })
  }
}

export class MoveVisitCommand implements TripCommand {
  readonly label = '방문 순서 변경'
  #day: number
  #id: string
  #direction: -1 | 1
  constructor(day: number, id: string, direction: -1 | 1) { this.#day = day; this.#id = id; this.#direction = direction }
  execute(draft: TripDraft) {
    return changeDay(draft, this.#day, (visits) => {
      const from = visitIndex(visits, this.#id)
      const to = from + this.#direction
      if (to < 0 || to >= visits.length) throw new Error('이동할 수 없는 방문 순서입니다.')
      const reordered = [...visits]
      const [visit] = reordered.splice(from, 1)
      reordered.splice(to, 0, visit)
      return reordered.map((item, index) => ({ ...item, time: visits[index].time }))
    })
  }
}

export class ChangeVisitTimeCommand implements TripCommand {
  readonly label = '방문 시각 변경'
  #day: number
  #id: string
  #time: string
  constructor(day: number, id: string, time: string) { this.#day = day; this.#id = id; this.#time = time }
  execute(draft: TripDraft) {
    return changeDay(draft, this.#day, (visits) => {
      const index = visitIndex(visits, this.#id)
      return visits.map((visit, position) => position === index ? { ...visit, time: this.#time } : visit)
    })
  }
}
