import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

// En la máquina de CI/Linux hay un Chromium ya descargado en esta ruta; en otras máquinas se usa
// el que instala `pnpm exec playwright install chromium-headless-shell`. También se puede forzar
// con FIXER_E2E_CHROME.
const CHROME_LINUX =
  '/home/box/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
const CHROME = process.env.FIXER_E2E_CHROME ?? (existsSync(CHROME_LINUX) ? CHROME_LINUX : undefined)
// Puerto del servidor de pruebas. Cámbialo con FIXER_E2E_PUERTO para correr varias copias a la vez.
const PUERTO = Number(process.env.FIXER_E2E_PUERTO ?? 3455)

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}`,
    trace: 'on-first-retry',
    launchOptions: {
      ...(CHROME ? { executablePath: CHROME } : {}),
      args: ['--no-sandbox'],
    },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'mobile-chrome',
      use: {
        ...devices['Pixel 7'],
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: {
    command: `pnpm exec next dev --port ${PUERTO}`,
    url: `http://127.0.0.1:${PUERTO}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_FIXER_MOCK: '1',
      // El .env.local del equipo puede apuntar a la API real: estas pruebas son siempre del mock.
      NEXT_PUBLIC_FIXER_DATOS: 'mock',
      // Mapa sin mosaicos externos: las pruebas no cargan OpenStreetMap ni dependen de la red.
      NEXT_PUBLIC_MAPA_ESTILO_URL: `http://127.0.0.1:${PUERTO}/mapa/estilo-sin-mosaicos.json`,
    },
  },
})