import { readFileSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { extname } from 'node:path'

// 실제 저장 모듈을 Node에서 실행할 때만 Vite 환경을 로컬 데모 값으로 대체합니다.
const env = { DEV: true, VITE_USE_FIREBASE_EMULATORS: 'true', VITE_FIREBASE_API_KEY: 'demo-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo-trippups.firebaseapp.com', VITE_FIREBASE_PROJECT_ID: 'demo-trippups',
  VITE_FIREBASE_STORAGE_BUCKET: 'demo-trippups.firebasestorage.app', VITE_FIREBASE_MESSAGING_SENDER_ID: '1234567890',
  VITE_FIREBASE_APP_ID: '1:1234567890:web:demo' }
registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(specifier.startsWith('.') && !extname(specifier) && !context.parentURL?.includes('/node_modules/')
      ? `${specifier}.ts` : specifier, context)
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file:') && url.endsWith('.ts') && !url.includes('/node_modules/')) {
      const source = readFileSync(new URL(url), 'utf8').replaceAll('import.meta.env', JSON.stringify(env)).replaceAll('import.meta.hot', 'undefined')
      return { format: 'module', source: stripTypeScriptTypes(source), shortCircuit: true }
    }
    return nextLoad(url, context)
  },
})
