import { getApps, initializeApp, type FirebaseOptions } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'

const firebaseEnvironment = {
  VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY?.trim(),
  VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
  VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim(),
  VITE_FIREBASE_STORAGE_BUCKET: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim(),
  VITE_FIREBASE_MESSAGING_SENDER_ID: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim(),
  VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
}

const missingVariables = Object.keys(firebaseEnvironment).filter(
  (name) => !firebaseEnvironment[name as keyof typeof firebaseEnvironment],
)

const options: FirebaseOptions = {
  apiKey: firebaseEnvironment.VITE_FIREBASE_API_KEY,
  authDomain: firebaseEnvironment.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: firebaseEnvironment.VITE_FIREBASE_PROJECT_ID,
  storageBucket: firebaseEnvironment.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: firebaseEnvironment.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: firebaseEnvironment.VITE_FIREBASE_APP_ID,
}

if (missingVariables.length) {
  console.error(`Firebase를 초기화할 수 없습니다. frontend/.env.local에서 빠진 설정을 확인해 주세요 (${missingVariables.join(', ')}).`)
}

export const firebaseApp = missingVariables.length
  ? null
  : getApps().find((app) => app.name === '[DEFAULT]') ?? initializeApp(options)

export const firebaseAuth = firebaseApp ? getAuth(firebaseApp) : null

export const useFirebaseEmulators = import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true'

if (useFirebaseEmulators && firebaseAuth && !firebaseAuth.emulatorConfig) {
  connectAuthEmulator(firebaseAuth, 'http://127.0.0.1:9099')
}
