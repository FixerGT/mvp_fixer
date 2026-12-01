import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config'

// Prueba de humo en modo `http`: la web habla con la API real (apps/api) en vez del mock.
// La API corre con PGlite en memoria (cada corrida empieza vacía, con la semilla) y manda el código
// en la respuesta solo a teléfonos 5555xxxx. Puertos libres por defecto: web 3513, API 3512.
const PUERTO = Number(process.env.FIXER_E2E_PUERTO ?? 3513)
const PUERTO_API = Number(process.env.FIXER_E2E_API_PUERTO ?? 3512)
const WEB = `http://127.0.0.1:${PUERTO}`

export default defineConfig({
  ...base,
  testDir: './e2e-http',
  use: { ...base.use, baseURL: WEB },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: [
    {
      command: 'pnpm exec tsx src/servidor.ts',
      cwd: '../api',
      url: `http://127.0.0.1:${PUERTO_API}/v1/salud`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        FIXER_ENTORNO: 'desarrollo',
        FIXER_API_PUERTO: String(PUERTO_API),
        FIXER_PGLITE_DIR: 'memoria',
        FIXER_ORIGENES: WEB,
        FIXER_CODIGO_EN_PANTALLA: '1',
        FIXER_TELEFONOS_PRUEBA: '5555*',
      },
    },
    {
      command: `pnpm exec next dev --port ${PUERTO}`,
      url: WEB,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NEXT_PUBLIC_FIXER_DATOS: 'http',
        NEXT_PUBLIC_FIXER_API_URL: `http://127.0.0.1:${PUERTO_API}`,
        NEXT_PUBLIC_FIXER_MOCK: '1',
        NEXT_PUBLIC_MAPA_ESTILO_URL: `${WEB}/mapa/estilo-sin-mosaicos.json`,
      },
    },
  ],
})
