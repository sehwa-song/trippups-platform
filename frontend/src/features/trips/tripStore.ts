import { collection, doc, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore'
import { travelDb } from '../travel/firebaseClient'
import type { TripDraft } from './plans'
import { validateTripDraft } from './tripDraftBuilder'

export type SavedTrip = TripDraft & { id: string; createdAt: Timestamp; updatedAt: Timestamp }

function tripsCollection(uid: string) {
  if (!travelDb) throw new Error('Firestore에 연결하지 못했습니다.')
  return collection(travelDb, 'users', uid, 'trips')
}

function validTrip(trip: SavedTrip) {
  try {
    validateTripDraft(trip)
    return trip.createdAt instanceof Timestamp && trip.updatedAt instanceof Timestamp
  } catch {
    return false
  }
}

export function watchTrips(uid: string, onTrips: (trips: SavedTrip[], unreadable: boolean) => void, onError: () => void) {
  return onSnapshot(query(tripsCollection(uid), orderBy('updatedAt', 'desc')), { includeMetadataChanges: true }, (result) => {
    if (!result.metadata.fromCache && !result.metadata.hasPendingWrites) {
      const trips = result.docs
        .map((item) => ({ ...(item.data() as Omit<SavedTrip, 'id'>), id: item.id }))
        .filter(validTrip)
      onTrips(trips, trips.length !== result.size)
    }
  }, onError)
}

export async function saveTrip(uid: string, draft: TripDraft, previous: SavedTrip | null) {
  validateTripDraft(draft)
  if (!draft.days.some(({ visits }) => visits.length)) throw new Error('방문 장소를 한 곳 이상 입력해 주세요.')
  const collection = tripsCollection(uid)
  if (!previous) {
    const reference = doc(collection)
    await setDoc(reference, { ...draft, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
    return reference.id
  }
  await editSavedTrip(uid, previous, draft)
  return previous.id
}

export async function deleteTrip(uid: string, previous: SavedTrip) {
  await editSavedTrip(uid, previous, null)
}

async function editSavedTrip(uid: string, previous: SavedTrip, draft: TripDraft | null) {
  if (!travelDb) throw new Error('Firestore에 연결하지 못했습니다.')
  const reference = doc(tripsCollection(uid), previous.id)
  await runTransaction(travelDb, async (transaction) => {
    const current = await transaction.get(reference)
    const updatedAt = current.data()?.updatedAt as Timestamp | undefined
    if (!updatedAt?.isEqual(previous.updatedAt)) {
      throw new Error('다른 화면에서 일정이 변경됐습니다. 저장 목록에서 일정을 다시 열어 주세요.')
    }
    if (draft) transaction.update(reference, { ...draft, updatedAt: serverTimestamp() })
    else transaction.delete(reference)
  })
}
