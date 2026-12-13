import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HttpPlanAdapter } from '../src/features/trips/planGateway.ts'
import { TravelPlanningFacade } from '../src/features/trips/travelPlanningFacade.ts'
import { draft, recommendation, settings } from './fixtures.mjs'

const user = { getIdToken: async () => 'fixture-token' }
const signal = () => new AbortController().signal
const result = () => ({ days: draft().days, recommendations: [recommendation()] })
const input = () => ({ settings, travelInterests: ['culture'], savedIds: ['1'] })

test('Adapter converts domain input into authenticated API request and validates the response', async () => {
  let request
  const adapter = new HttpPlanAdapter(async function (url, options) {
    assert.equal(this, globalThis, 'Native browser fetch must keep its global receiver')
    request = { url, ...options }
    return Response.json(result())
  })
  const actual = await adapter.plan(user, input(), signal())
  assert.equal(request.url, '/api/trips/plan')
  assert.equal(request.method, 'POST')
  assert.equal(request.headers.Authorization, 'Bearer fixture-token')
  assert.deepEqual(JSON.parse(request.body), { ...settings, travelInterests: ['culture'], savedIds: ['1'] })
  assert.deepEqual(actual, result())
})

test('Adapter handles authentication failure, provider errors, invalid response and invalid recommendation', async () => {
  for (const [response, message] of [
    [new Response('{}', { status: 401 }), /로그인/],
    [Response.json({ detail: '서비스 설정 필요' }, { status: 503 }), /서비스 설정/],
    [Response.json({ days: [] }), /응답 형식/],
    [Response.json({ ...result(), recommendations: [recommendation('8', { latitude: null })] }), /응답 형식/],
  ]) {
    const adapter = new HttpPlanAdapter(async () => response)
    await assert.rejects(adapter.plan(user, input(), signal()), message)
  }
})

test('Adapter accepts festival candidates later in the trip but rejects candidates outside it', async () => {
  const festival = recommendation('8', { category: 'festival', eventStart: '2026-12-14', eventEnd: '2026-12-14' })
  const adapter = new HttpPlanAdapter(async () => Response.json({ ...result(), recommendations: [festival] }))
  assert.equal((await adapter.plan(user, input(), signal())).recommendations[0].place.id, '8')
  festival.place.eventStart = '2026-12-15'
  festival.place.eventEnd = '2026-12-15'
  await assert.rejects(adapter.plan(user, input(), signal()), /응답 형식/)
})

test('Adapter does not send a request when cancelled during token acquisition', async () => {
  const controller = new AbortController()
  let calls = 0
  const adapter = new HttpPlanAdapter(async () => { calls++; return Response.json(result()) })
  await assert.rejects(adapter.plan({ getIdToken: async () => { controller.abort(); return 'token' } }, input(), controller.signal), { name: 'AbortError' })
  assert.equal(calls, 0)
})

test('Facade selects the 12 latest unique interested IDs in the selected region and builds the draft', async () => {
  let received
  const facade = new TravelPlanningFacade({ plan: async (_user, request) => { received = request; return result() } })
  const choices = Array.from({ length: 15 }, (_, index) => ({ decision: 'interested', destination: recommendation(String(index + 1)).place,
    updatedAt: { toMillis: () => index }, description: '' }))
  choices.push({ ...choices[14], decision: 'dismissed' }, { ...choices[14], destination: recommendation('999', { region: '부산' }).place })
  const original = [...choices]
  const actual = await facade.prepare(user, settings, ['culture'], choices, signal(), '나의 여행')
  assert.deepEqual(received.savedIds, Array.from({ length: 12 }, (_, index) => String(15 - index)))
  assert.deepEqual(choices, original)
  assert.equal(actual.draft.title, '나의 여행')
  assert.deepEqual(actual.draft.days, draft().days)
})

test('Facade validates before calling the gateway and does not invent a draft for empty results', async () => {
  let calls = 0
  const facade = new TravelPlanningFacade({ plan: async () => { calls++; return { days: [{ visits: [] }, { visits: [] }], recommendations: [] } } })
  await assert.rejects(facade.prepare(user, { ...settings, budget: -1 }, [], [], signal()))
  assert.equal(calls, 0)
  assert.equal((await facade.prepare(user, settings, [], [], signal())).draft, null)
})

test('Facade propagates failures and rejects cancelled results without presenting success', async () => {
  const controller = new AbortController()
  const facade = new TravelPlanningFacade({ plan: async () => { controller.abort(); return result() } })
  await assert.rejects(facade.prepare(user, settings, [], [], controller.signal), { name: 'AbortError' })
  const failing = new TravelPlanningFacade({ plan: async () => { throw new Error('조회 실패') } })
  await assert.rejects(failing.prepare(user, settings, [], [], signal()), /조회 실패/)
})
