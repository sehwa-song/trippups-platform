import type { TripDraft } from './plans'
import { validateTripDraft } from './tripDraftBuilder'
import type { TripCommand } from './tripCommands'

function freezeDraft(draft: TripDraft): TripDraft {
  draft.days.forEach((day) => {
    day.visits.forEach((visit) => { Object.freeze(visit.place); Object.freeze(visit) })
    Object.freeze(day.visits)
    Object.freeze(day)
  })
  Object.freeze(draft.days)
  return Object.freeze(draft)
}

// Memento: caretaker는 스냅샷 내부를 읽거나 수정하지 않고 보관·반환만 합니다.
export class TripMemento {
  #draft: TripDraft
  constructor(draft: TripDraft) { this.#draft = structuredClone(draft) }
  restore() { return structuredClone(this.#draft) }
}

// Originator / Command receiver: 유효한 변경만 현재 일정으로 반영합니다.
export class TripDocument {
  #draft: TripDraft
  constructor(draft: TripDraft) { validateTripDraft(draft, true); this.#draft = freezeDraft(structuredClone(draft)) }
  get draft() { return this.#draft }
  capture() { return new TripMemento(this.#draft) }
  restore(memento: TripMemento) { this.#draft = freezeDraft(memento.restore()) }
  execute(command: TripCommand) {
    const next = command.execute(this.#draft)
    validateTripDraft(next, true)
    this.#draft = freezeDraft(structuredClone(next))
  }
}

export class TripHistory {
  #past: TripMemento[] = []
  #future: TripMemento[] = []
  #limit: number
  constructor(limit = 50) {
    if (!Number.isInteger(limit) || limit < 1) throw new Error('Invalid history limit')
    this.#limit = limit
  }
  get canUndo() { return this.#past.length > 0 }
  get canRedo() { return this.#future.length > 0 }
  record(before: TripMemento) {
    this.#past.push(before)
    if (this.#past.length > this.#limit) this.#past.shift()
    this.#future = []
  }
  undo(current: TripMemento) {
    const previous = this.#past.pop()
    if (previous) this.#future.push(current)
    return previous
  }
  redo(current: TripMemento) {
    const next = this.#future.pop()
    if (next) this.#past.push(current)
    return next
  }
}
