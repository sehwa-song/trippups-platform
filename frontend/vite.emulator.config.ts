import { defineConfig, mergeConfig } from 'vite'
import base from './vite.config'

// 별도 개발 명령에서만 고정된 demo 프로젝트를 사용하며 .env.local을 수정하지 않습니다.
export default defineConfig(({ command }) => {
  if (command !== 'serve') throw new Error('Emulator 설정은 개발 서버에서만 사용합니다.')
  const demo = { VITE_USE_FIREBASE_EMULATORS: 'true', VITE_FIREBASE_API_KEY: 'demo-key',
    VITE_FIREBASE_AUTH_DOMAIN: 'demo-trippups.firebaseapp.com', VITE_FIREBASE_PROJECT_ID: 'demo-trippups',
    VITE_FIREBASE_STORAGE_BUCKET: 'demo-trippups.firebasestorage.app', VITE_FIREBASE_MESSAGING_SENDER_ID: '1234567890',
    VITE_FIREBASE_APP_ID: '1:1234567890:web:demo' }
  return mergeConfig(base, {
    define: Object.fromEntries(Object.entries(demo).map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)])),
    server: { host: '127.0.0.1', port: 5174, strictPort: true, proxy: { '/api': 'http://127.0.0.1:8001' } },
  })
})
