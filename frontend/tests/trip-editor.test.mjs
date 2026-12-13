import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TripDraftBuilder, validateTripDraft } from '../src/features/trips/tripDraftBuilder.ts'
import { TripEditor } from '../src/features/trips/tripEditor.ts'
import { TripDocument, TripMemento } from '../src/features/trips/tripHistory.ts'
import { AddVisitCommand, RemoveVisitCommand, MoveVisitCommand, ChangeVisitTimeCommand, RenameTripCommand } from '../src/features/trips/tripCommands.ts'
import { draft, recommendation, settings } from './fixtures.mjs'

test('Builder creates independent drafts and requires complete valid settings and days', () => {
  const source = draft()
  const builder = new TripDraftBuilder(settings).withDays(source.days)
  const first = builder.build()
  assert.equal(first.title, '서울 2일 여행')
  source.days[0].visits[0].place.name = '외부 수정'
  first.days[0].visits[0].place.name = '결과 수정'
  assert.equal(builder.build().days[0].visits[0].place.name, '장소 1')
  assert.throws(() => new TripDraftBuilder(settings).build(), /날짜별/)
  for (const invalid of [{ startDate: '2026-02-30' }, { endDate: '2026-12-21' }, { endDate: '2026-12-12' },
    { region: '없는 지역' }, { style: 'constructor' }, { budget: -1 }, { budget: 1.5 }]) {
    assert.throws(() => new TripDraftBuilder({ ...settings, ...invalid }))
  }
  assert.throws(() => builder.withTitle('').build(), /이름/)
  assert.throws(() => new TripDraftBuilder(settings).withDays([]).build(), /일정 수/)
})

test('Commands keep time slots when moving and undo/redo all edit types without touching the source', () => {
  const source = draft()
  const editor = new TripEditor(source)
  editor.execute(new MoveVisitCommand(0, '2', -1))
  assert.deepEqual(editor.getSnapshot().draft.days[0].visits.map(({ place, time }) => [place.id, time]), [['2', '09:30'], ['1', '12:30']])
  editor.execute(new ChangeVisitTimeCommand(0, '1', '14:00'))
  editor.execute(new AddVisitCommand(1, recommendation('3')))
  editor.execute(new RemoveVisitCommand(0, '2'))
  editor.execute(new RenameTripCommand('수정 여행'))
  const final = structuredClone(editor.getSnapshot().draft)
  for (let i = 0; i < 5; i++) editor.undo()
  assert.deepEqual(editor.getSnapshot().draft, source)
  assert.equal(editor.getSnapshot().canUndo, false)
  for (let i = 0; i < 5; i++) editor.redo()
  assert.deepEqual(editor.getSnapshot().draft, final)
  assert.deepEqual(source, draft())
  assert.equal(editor.getSnapshot().canRedo, false)
})

test('Failed edits preserve both the draft and history and do not publish a success', () => {
  const editor = new TripEditor(draft())
  let notifications = 0
  editor.subscribe(() => notifications++)
  const before = editor.getSnapshot()
  for (const command of [new AddVisitCommand(1, recommendation('1')), new MoveVisitCommand(0, '1', -1),
    new RemoveVisitCommand(0, '999'), new ChangeVisitTimeCommand(0, '1', '25:00'), new AddVisitCommand(9, recommendation('3')),
    new AddVisitCommand(1, recommendation('3', { region: '부산' }))]) {
    assert.throws(() => editor.execute(command))
    assert.equal(editor.getSnapshot(), before)
  }
  assert.equal(notifications, 0)
  assert.equal(editor.getSnapshot().canUndo, false)
})

test('Capacity, duplicates across days and festival dates are enforced even without UI filtering', () => {
  const editor = new TripEditor(draft())
  editor.execute(new AddVisitCommand(0, recommendation('3')))
  editor.execute(new AddVisitCommand(0, recommendation('4')))
  assert.throws(() => editor.execute(new AddVisitCommand(0, recommendation('5'))), /최대 4곳/)
  const festival = recommendation('8', { category: 'festival', eventStart: '2026-12-14', eventEnd: '2026-12-14' })
  assert.throws(() => editor.execute(new AddVisitCommand(0, festival)))
  editor.execute(new AddVisitCommand(1, festival))
  assert.throws(() => editor.execute(new AddVisitCommand(1, festival)), /중복/)
  const invalid = draft()
  invalid.days[0].visits[0].place.latitude = NaN
  assert.throws(() => validateTripDraft(invalid), /여행지/)
})

test('A new edit clears redo and opening a new draft clears all previous history', () => {
  const editor = new TripEditor(draft())
  editor.execute(new RenameTripCommand('이전 이름'))
  editor.undo()
  editor.execute(new RenameTripCommand('다른 이름'))
  assert.equal(editor.getSnapshot().canRedo, false)
  const next = { ...draft(), title: '다른 여행' }
  editor.reset(next)
  editor.undo()
  assert.deepEqual(editor.getSnapshot().draft, next)
  assert.equal(editor.getSnapshot().canUndo, false)
})

test('History has a bounded memory budget', () => {
  const editor = new TripEditor(draft(), 2)
  for (const title of ['첫 번째', '두 번째', '세 번째']) editor.execute(new RenameTripCommand(title))
  editor.undo(); editor.undo(); editor.undo()
  assert.equal(editor.getSnapshot().draft.title, '첫 번째')
  assert.equal(editor.getSnapshot().canUndo, false)
})

test('Memento captures nested data by value and restores through the originator', () => {
  const source = draft()
  const memento = new TripMemento(source)
  source.days[0].visits[0].place.name = '외부 변경'
  const restored = memento.restore()
  restored.days[0].visits[0].place.name = '복사본 변경'
  const document = new TripDocument(source)
  document.restore(memento)
  assert.equal(document.draft.days[0].visits[0].place.name, '장소 1')
})

test('Observer notifies multiple consumers, supports unsubscribe and provides stable immutable snapshots', () => {
  const editor = new TripEditor(draft())
  let first = 0, second = 0
  const stop = editor.subscribe(() => first++)
  editor.subscribe(() => second++)
  assert.equal(editor.getSnapshot(), editor.getSnapshot())
  editor.execute(new RenameTripCommand('새 이름'))
  stop()
  editor.undo()
  assert.equal(first, 1)
  assert.equal(second, 2)
  assert.throws(() => { editor.getSnapshot().draft.days[0].visits[0].place.name = '변조' }, TypeError)
})
