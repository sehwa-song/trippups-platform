import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { firebaseApp, useFirebaseEmulators } from '../../lib/firebase'

export const travelDb = firebaseApp ? getFirestore(firebaseApp) : null

if (useFirebaseEmulators && travelDb && !import.meta.hot?.data.firestoreEmulatorConnected) {
  connectFirestoreEmulator(travelDb, '127.0.0.1', 8080)
  if (import.meta.hot) import.meta.hot.data.firestoreEmulatorConnected = true
}
