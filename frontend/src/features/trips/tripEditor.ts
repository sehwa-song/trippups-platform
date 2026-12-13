import type { TripDraft } from './plans'
import type { TripCommand } from './tripCommands'
import { TripDocument, TripHistory } from './tripHistory'

export type TripEditorSnapshot = { draft: TripDraft; canUndo: boolean; canRedo: boolean; lastAction: string }

// Observer subject / Command invoker: React와 독립적인 구독·해제 및 변경 알림을 제공합니다.
export class TripEditor {
  #document: TripDocument
  #history: TripHistory
  #historyLimit: number
  #listeners = new Set<() => void>()
  #snapshot: TripEditorSnapshot

  constructor(draft: TripDraft, historyLimit = 50) {
    this.#document = new TripDocument(draft)
    this.#history = new TripHistory(historyLimit)
    this.#historyLimit = historyLimit
    this.#snapshot = this.#state('')
  }

  getSnapshot = () => this.#snapshot
  subscribe = (listener: () => void) => {
    this.#listeners.add(listener)
    return () => { this.#listeners.delete(listener) }
  }

  execute(command: TripCommand) {
    const before = this.#document.capture()
    this.#document.execute(command)
    this.#history.record(before)
    this.#publish(command.label)
  }

  undo() {
    const previous = this.#history.undo(this.#document.capture())
    if (previous) { this.#document.restore(previous); this.#publish('실행 취소') }
  }

  redo() {
    const next = this.#history.redo(this.#document.capture())
    if (next) { this.#document.restore(next); this.#publish('다시 실행') }
  }

  reset(draft: TripDraft) {
    // 새 일정 열기·추천 재생성·저장 완료 시 이전 편집 이력을 이어받지 않습니다.
    const document = new TripDocument(draft)
    this.#document = document
    this.#history = new TripHistory(this.#historyLimit)
    this.#publish('')
  }

  #state(lastAction: string): TripEditorSnapshot {
    return Object.freeze({ draft: this.#document.draft, canUndo: this.#history.canUndo, canRedo: this.#history.canRedo, lastAction })
  }

  #publish(action: string) {
    this.#snapshot = this.#state(action)
    for (const listener of [...this.#listeners]) listener()
  }
}
