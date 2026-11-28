import { defineConfig } from 'vitest/config'

// Solo funciones puras de presentación (features/*/model y plantillas).
export default defineConfig({
  test: { include: ['src/**/*.test.ts'] },
})
