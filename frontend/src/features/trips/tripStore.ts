import { collection, doc, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore'
import { travelDb } from '../travel/firebaseClient'
import { categoryOptions } from '../travel/destinations'
import { canVisitOn, dateForDay, dayCount, type TripDraft, type TripVisit } from './plans'

export type SavedTrip = TripDraft & { id: string; createdAt: Timestamp; updatedAt: Timestamp }

function tripsCollection(uid: string) {
  if (!travelDb) throw new Error('Firestore에 연결하지 못했습니다.')
  return collection(travelDb, 'users', uid, 'trips')
}

function isDate(value: string) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && dateForDay(value, 0) === value
}

function validVisit(visit: TripVisit, region: string, date: string) {
  if (!visit?.place) return false
  const { place } = visit
  return typeof place.id === 'string' && /^[0-9]{1,24}$/.test(place.id)
    && typeof place.name === 'string' && typeof place.address === 'string'
    && place.region === region && categoryOptions.includes(place.category)
    && Number.isFinite(place.latitude) && Math.abs(place.latitude) <= 90
    && Number.isFinite(place.longitude) && Math.abs(place.longitude) <= 180
    && (place.latitude !== 0 || place.longitude !== 0)
    && (place.category === 'festival' ? place.eventStart !== null && place.eventEnd !== null
      && isDate(place.eventStart) && isDate(place.eventEnd) && canVisitOn(visit, date)
      : place.eventStart === null && place.eventEnd === null)
    && typeof visit.reason === 'string' && typeof visit.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(visit.time)
}

function validTrip(trip: SavedTrip) {
  return isDate(trip.startDate) && isDate(trip.endDate)
    && trip.createdAt instanceof Timestamp && trip.updatedAt instanceof Timestamp
    && Array.isArray(trip.days) && trip.days.length === dayCount(trip)
    && trip.days.every((day, offset) => Array.isArray(day?.visits)
      && day.visits.every((visit) => validVisit(visit, trip.region, dateForDay(trip.startDate, offset))))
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
