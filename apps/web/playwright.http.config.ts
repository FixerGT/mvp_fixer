import { defineConfig } from '@playwright/test'
import base from './playwright.config'

// Toda la suite e2e en modo `http`: la web habla con la API real (apps/api) en vez del mock.
// La API corre en modo de pruebas: PGlite en memoria con la semilla, archivos en memoria, el código
// en la respuesta para cualquier teléfono, la hora que fija cada prueba (cabecera X-Fixer-Reloj)
// y /v1/pruebas/* para volver a la semilla entre pruebas. Puertos por defecto: web 3611, API 3612.
const PUERTO = Number(process.env.FIXER_E2E_PUERTO ?? 3611)
const PUERTO_API = Number(process.env.FIXER_E2E_API_PUERTO ?? 3612)
const WEB = `http://127.0.0.1:${PUERTO}`
const API = `http://127.0.0.1:${PUERTO_API}`

// Lo leen los ayudantes de las pruebas (e2e/utils.ts) en el proceso principal y en los workers.
process.env.FIXER_E2E_MODO = 'http'
process.env.FIXER_E2E_API_URL = API

export default defineConfig({
  ...base,
  testDir: '.',
  testMatch: /e2e(-http)?[\\/].*\.spec\.ts$/,
  use: { ...base.use, baseURL: WEB },
  webServer: [
    {
      command: 'pnpm exec tsx src/servidor.ts',
      cwd: '../api',
      url: `${API}/v1/salud`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        FIXER_ENTORNO: 'desarrollo',
        FIXER_API_PUERTO: String(PUERTO_API),
        FIXER_PGLITE_DIR: 'memoria',
        FIXER_ARCHIVOS: 'memoria',
        FIXER_ORIGENES: WEB,
        FIXER_CODIGO_EN_PANTALLA: '1',
        FIXER_TELEFONOS_PRUEBA: '*',
        FIXER_MODO_PRUEBAS: '1',
        FIXER_LIMITE_IP_ACCESO: '100000',
        FIXER_LIMITE_IP_PUBLICO: '100000',
      },
    },
    {
      command: `pnpm exec next dev --port ${PUERTO}`,
      url: WEB,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NEXT_PUBLIC_FIXER_DATOS: 'http',
        NEXT_PUBLIC_FIXER_API_URL: API,
        NEXT_PUBLIC_FIXER_MOCK: '1',
        NEXT_PUBLIC_MAPA_ESTILO_URL: `${WEB}/mapa/estilo-sin-mosaicos.json`,
      },
    },
  ],
})
