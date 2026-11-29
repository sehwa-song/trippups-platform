import type { User } from 'firebase/auth'
import { doc, onSnapshot, runTransaction, serverTimestamp, updateDoc, type Timestamp } from 'firebase/firestore'
import { categoryOptions, type TravelCategory } from '../travel/destinations'
import { travelDb } from '../travel/firebaseClient'

export const profileLanguages = {
  ko: '한국어',
  en: 'English',
  ja: '日本語',
  zh: '中文',
} as const

export type ProfileLanguage = keyof typeof profileLanguages

export type ProfileFields = {
  displayName: string
  photoURL: string
  bio: string
  preferredLanguage: ProfileLanguage
  travelInterests: TravelCategory[]
}

export type UserProfile = ProfileFields & {
  uid: string
  createdAt: Timestamp | null
  updatedAt: Timestamp | null
}

function profileDocument(uid: string) {
  if (!travelDb) throw new Error('Firestore is unavailable')
  return doc(travelDb, 'users', uid)
}

function authPhotoURL(value: string | null): string {
  return value?.startsWith('https://') && value.length <= 2048 ? value : ''
}

export async function initializeUserProfile(user: User) {
  if (!travelDb) throw new Error('Firestore is unavailable')
  const reference = profileDocument(user.uid)
  const preferences = doc(travelDb, 'users', user.uid, 'travelPreferences', 'main')

  await runTransaction(travelDb, async (transaction) => {
    const existing = await transaction.get(reference)
    if (existing.exists()) return

    const legacyCategories: unknown = (await transaction.get(preferences)).data()?.categories
    const travelInterests = Array.isArray(legacyCategories)
      ? categoryOptions.filter((category) => legacyCategories.includes(category))
      : []

    transaction.set(reference, {
      uid: user.uid,
      displayName: (user.displayName ?? '').trim().slice(0, 60),
      photoURL: authPhotoURL(user.photoURL),
      bio: '',
      preferredLanguage: 'ko',
      travelInterests,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  })
}

export function watchUserProfile(uid: string, onProfile: (profile: UserProfile) => void, onError: () => void) {
  return onSnapshot(profileDocument(uid), { includeMetadataChanges: true }, (snapshot) => {
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return
    const profile = snapshot.data()
    if (profile) onProfile(profile as UserProfile)
    else onError()
  }, onError)
}

export async function saveUserProfile(uid: string, changes: Partial<ProfileFields>) {
  if (Object.keys(changes).length) await updateDoc(profileDocument(uid), { ...changes, updatedAt: serverTimestamp() })
}
