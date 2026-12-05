import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // PGlite arranca Postgres en WebAssembly: la primera base de cada archivo tarda unos segundos.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
})
