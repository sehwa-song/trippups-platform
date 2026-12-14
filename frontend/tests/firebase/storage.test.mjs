import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { collection, doc, getDocFromServer, getDocsFromServer, setDoc, terminate, setLogLevel } from 'firebase/firestore'
import { deleteApp } from 'firebase/app'
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { requireEmulators, projectId, trip, place } from './helpers.mjs'

requireEmulators()
setLogLevel('silent')
let auth, db, app, profiles, choices, trips, owner
const email = 'storage-owner@example.test', password = 'Local-demo-1234!'

function waitForTrips(predicate) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { stop(); reject(new Error('Server trip snapshot timed out')) }, 10000)
    const stop = trips.watchTrips(owner.uid, (items, unreadable) => {
      if (unreadable) { clearTimeout(timer); stop(); reject(new Error('Unreadable trip returned')) }
      else if (predicate(items)) { clearTimeout(timer); stop(); resolve(items) }
    }, () => { clearTimeout(timer); stop(); reject(new Error('Trip listener failed')) })
  })
}

before(async () => {
  const firebase = await import('../../src/lib/firebase.ts')
  auth = firebase.firebaseAuth; app = firebase.firebaseApp
  db = (await import('../../src/features/travel/firebaseClient.ts')).travelDb
  profiles = await import('../../src/features/profile/profileStore.ts')
  choices = await import('../../src/features/travel/choices.ts')
  trips = await import('../../src/features/trips/tripStore.ts')
  owner = (await createUserWithEmailAndPassword(auth, email, password)).user
})
after(async () => { if (auth) await signOut(auth); if (db) await terminate(db); if (app) await deleteApp(app) })

test('Real Auth + storage modules create profile and preserve choices after sign-out and re-login', async () => {
  await profiles.initializeUserProfile(owner)
  await profiles.saveUserProfile(owner.uid, { displayName: '저장 검증', travelInterests: ['culture'] })
  const { eventStart, eventEnd, ...destination } = place('101')
  await choices.recordChoice(owner.uid, { ...destination, imageUrl: '', imageLicense: '', tags: ['서울'] }, '설명', 'interested')
  await signOut(auth)
  await signInWithEmailAndPassword(auth, email, password)
  const profile = await getDocFromServer(doc(db, 'users', owner.uid))
  assert.equal(profile.data().displayName, '저장 검증')
  assert.deepEqual(profile.data().travelInterests, ['culture'])
  assert.equal((await getDocFromServer(doc(db, 'users', owner.uid, 'travelChoices', '101'))).data().decision, 'interested')
  await choices.removeSavedDestination(owner.uid, '101')
  assert.equal((await getDocFromServer(doc(db, 'users', owner.uid, 'travelChoices', '101'))).data().decision, 'removed')
})

test('Real save/watch/edit/delete modules complete the trip CRUD flow and persistence check', async () => {
  const { createdAt, updatedAt, ...draft } = trip()
  const id = await trips.saveTrip(owner.uid, draft, null)
  const [saved] = await waitForTrips(items => items.some(t => t.id === id))
  await signOut(auth)
  await signInWithEmailAndPassword(auth, email, password)
  assert.equal((await getDocFromServer(doc(db, 'users', owner.uid, 'trips', id))).data().title, draft.title)
  await trips.saveTrip(owner.uid, { ...draft, title: '수정한 여행' }, saved)
  const [edited] = await waitForTrips(items => items.some(t => t.title === '수정한 여행'))
  await trips.deleteTrip(owner.uid, edited)
  await waitForTrips(items => items.every(t => t.id !== id))
  assert.equal((await getDocFromServer(doc(db, 'users', owner.uid, 'trips', id))).exists(), false)
})

test('Stale edit and delete are rejected and cannot overwrite changes from another screen', async () => {
  const { createdAt, updatedAt, ...draft } = trip()
  const id = await trips.saveTrip(owner.uid, draft, null)
  const [saved] = await waitForTrips(items => items.some(t => t.id === id))
  await trips.saveTrip(owner.uid, { ...draft, title: '다른 화면에서 수정' }, saved)
  await assert.rejects(trips.saveTrip(owner.uid, { ...draft, title: '오래된 덮어쓰기' }, saved), /다른 화면/)
  await assert.rejects(trips.deleteTrip(owner.uid, saved), /다른 화면/)
  assert.equal((await getDocFromServer(doc(db, 'users', owner.uid, 'trips', id))).data().title, '다른 화면에서 수정')
})

test('A different signed-in account cannot use actual storage functions to write the owner path', async () => {
  const { createdAt, updatedAt, ...draft } = trip()
  const outsider = (await createUserWithEmailAndPassword(auth, 'storage-outsider@example.test', password)).user
  await profiles.initializeUserProfile(outsider)
  await assert.rejects(trips.saveTrip(owner.uid, draft, null), error => error.code === 'permission-denied')
  await assert.rejects(getDocFromServer(doc(db, 'users', owner.uid)), error => error.code === 'permission-denied')
  await signOut(auth)
  await assert.rejects(trips.saveTrip(owner.uid, draft, null), error => error.code === 'permission-denied')
  await signInWithEmailAndPassword(auth, email, password)
})

test('Saving a shorter schedule removes obsolete day documents and deletion removes all children', async () => {
  const { createdAt, updatedAt, ...draft } = trip({ endDate: '2026-12-19', days: Array.from({ length: 7 }, (_, index) => ({
    visits: [{ place: place(String(200 + index), { category: 'festival', eventStart: '2026-12-13', eventEnd: '2026-12-19' }), reason: '검증', time: '09:30' }],
  })) })
  const id = await trips.saveTrip(owner.uid, draft, null)
  const saved = (await waitForTrips(items => items.some(t => t.id === id))).find(t => t.id === id)
  await trips.saveTrip(owner.uid, { ...draft, endDate: draft.startDate, days: [draft.days[0]] }, saved)
  const shortened = (await waitForTrips(items => items.some(t => t.id === id && t.days.length === 1))).find(t => t.id === id)
  assert.equal((await getDocsFromServer(collection(db, 'users', owner.uid, 'trips', id, 'days'))).size, 1)
  await trips.deleteTrip(owner.uid, shortened)
  const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080 } })
  try {
    await env.withSecurityRulesDisabled(async context => {
      assert.equal((await getDocsFromServer(collection(context.firestore(), 'users', owner.uid, 'trips', id, 'days'))).size, 0)
    })
  } finally { await env.cleanup() }
})

test('Legacy inline schedules remain readable and migrate atomically on the next save', async () => {
  const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080 } })
  try {
    await env.withSecurityRulesDisabled(context => setDoc(doc(context.firestore(), 'users', owner.uid, 'trips', 'legacy'), trip()))
    const legacy = (await waitForTrips(items => items.some(t => t.id === 'legacy'))).find(t => t.id === 'legacy')
    await trips.saveTrip(owner.uid, { ...legacy, title: '전환된 여행' }, legacy)
    const migrated = (await waitForTrips(items => items.some(t => t.id === 'legacy' && t.title === '전환된 여행'))).find(t => t.id === 'legacy')
    const stored = (await getDocFromServer(doc(db, 'users', owner.uid, 'trips', 'legacy'))).data()
    assert.equal(stored.schemaVersion, 2)
    assert.equal('days' in stored, false)
    assert.equal(migrated.days[0].visits[0].place.id, '1')
  } finally { await env.cleanup() }
})

test('Real mate storage persists private contact, updates, rejects stale edits and deletes atomically', async () => {
  const mates = await import('../../src/features/mates/mateStore.ts')
  const draft = { title: '제주 노을 여행', displayName: '검증 여행자', description: '함께 걸어요.', region: '제주', startDate: '2099-12-01', endDate: '2099-12-03', style: 'relaxed', interests: ['nature'] }
  const id = await mates.saveMatePost(owner.uid, draft, 'contact@example.test', null)
  const read = async () => ({ ...(await getDocFromServer(doc(db, 'matePosts', id))).data(), id })
  const saved = await read()
  assert.equal(await mates.readMateContact(id), 'contact@example.test')
  assert.equal('email' in saved, false)
  const watched = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { stop(); reject(new Error('Mate snapshot timed out')) }, 10000)
    const stop = mates.watchMatePosts((items, unreadable) => { if (items.some(p => p.id === id)) { clearTimeout(timer); stop(); resolve({ items, unreadable }) } }, () => { clearTimeout(timer); stop(); reject(new Error('Mate listener failed')) })
  })
  assert.equal(watched.unreadable, false)
  await signOut(auth); await signInWithEmailAndPassword(auth, email, password)
  assert.equal((await read()).title, draft.title)
  await mates.saveMatePost(owner.uid, { ...draft, title: '함께하는 제주' }, 'updated@example.test', saved)
  await assert.rejects(mates.saveMatePost(owner.uid, draft, 'old@example.test', saved), /다른 화면/)
  await assert.rejects(mates.changeMateStatus(owner.uid, saved, true), /다른 화면/)
  assert.equal(await mates.readMateContact(id), 'updated@example.test')
  await mates.changeMateStatus(owner.uid, await read())
  assert.equal((await read()).status, 'closed')
  await mates.changeMateStatus(owner.uid, await read())
  assert.equal((await read()).status, 'open')
  await mates.changeMateStatus(owner.uid, await read(), true)
  assert.equal((await getDocFromServer(doc(db, 'matePosts', id))).exists(), false)
  const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080 } })
  try { await env.withSecurityRulesDisabled(async context => assert.equal((await getDocFromServer(doc(context.firestore(), 'matePosts', id, 'private', 'contact'))).exists(), false)) }
  finally { await env.cleanup() }
})
