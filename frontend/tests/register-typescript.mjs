// Node 24의 내장 TypeScript 타입 제거를 사용합니다. 앱의 Vite import 경로를 테스트에서도 해석합니다.
import { registerHooks } from 'node:module'
import { extname } from 'node:path'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && !extname(specifier)) return nextResolve(`${specifier}.ts`, context)
    return nextResolve(specifier, context)
  },
})
