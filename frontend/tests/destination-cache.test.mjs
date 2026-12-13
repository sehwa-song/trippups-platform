import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CachedDestinationGateway } from '../src/features/travel/destinationGateway.ts'

const signal = () => new AbortController().signal

test('Proxy reuses public descriptions, isolates cached objects and refreshes at expiry', async () => {
  let now = 0, requests = 0
  const proxy = new CachedDestinationGateway({ describe: async () => ({ description: `설명 ${++requests}` }) }, 100, 2, () => now)
  const first = await proxy.describe('1', signal())
  first.description = '외부 변경'
  now = 99
  assert.equal((await proxy.describe('1', signal())).description, '설명 1')
  now = 100
  assert.equal((await proxy.describe('1', signal())).description, '설명 2')
  assert.equal(requests, 2)
})

test('Proxy bounds cache entries and always delegates list queries with their original arguments', async () => {
  let requests = 0, received
  const source = { describe: async () => ({ description: `${++requests}` }), list: async (...args) => { received = args; return { items: [], nextPage: 2 } } }
  const proxy = new CachedDestinationGateway(source, 100, 1, () => 0)
  await proxy.describe('1', signal()); await proxy.describe('2', signal()); await proxy.describe('1', signal())
  assert.equal(requests, 3)
  const token = signal()
  assert.deepEqual(await proxy.list(1, ['culture'], token), { items: [], nextPage: 2 })
  assert.deepEqual(received, [1, ['culture'], token])
})

test('Proxy does not cache errors, malformed descriptions or cancelled responses, including cache hits', async () => {
  let requests = 0
  const source = { describe: async () => { if (++requests === 1) throw new Error('offline'); return { description: '정상' } } }
  const proxy = new CachedDestinationGateway(source)
  await assert.rejects(proxy.describe('1', signal()), /offline/)
  await proxy.describe('1', signal())
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(proxy.describe('1', controller.signal), { name: 'AbortError' })
  assert.equal(requests, 2)
  const cancelled = new AbortController()
  let cancelledCalls = 0
  const cancelling = new CachedDestinationGateway({ describe: async () => { cancelledCalls++; cancelled.abort(); return { description: '취소' } } })
  await assert.rejects(cancelling.describe('2', cancelled.signal), { name: 'AbortError' })
  await cancelling.describe('2', signal())
  assert.equal(cancelledCalls, 2)
  let malformedCalls = 0
  const malformed = new CachedDestinationGateway({ describe: async () => { malformedCalls++; return { description: null } } })
  await assert.rejects(malformed.describe('3', signal()), /형식/)
  await assert.rejects(malformed.describe('3', signal()), /형식/)
  assert.equal(malformedCalls, 2)
})
