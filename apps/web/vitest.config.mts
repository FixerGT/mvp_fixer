import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Solo funciones puras de presentación (features/*/model y plantillas).
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['src/**/*.test.ts'] },
})
