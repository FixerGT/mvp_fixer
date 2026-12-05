import { expect, test } from '@playwright/test'
import { crearCliente, entrarConCodigo, limpiarAlmacen, TELEFONO_EQUIPO } from '../e2e/utils'

// Modo http: los datos viven en la API (PGlite en memoria), no en el navegador.

test.beforeEach(async ({ page }) => {
  await limpiarAlmacen(page)
})

test('cliente nuevo entra con código, crea su cuenta y ve Mi hogar', async ({ page, context }) => {
  await crearCliente(page, { nombre: 'Ana Morales', telefono: '55551234' })

  // La sesión es una cookie httpOnly de la API; el navegador no guarda ningún token.
  const cookies = await context.cookies()
  const sesion = cookies.find((c) => c.name === 'fixer_sesion')
  expect(sesion?.httpOnly).toBe(true)
  expect(sesion?.sameSite).toBe('Lax')
  const guardada = await page.evaluate(() => localStorage.getItem('fixer-sesion'))
  expect(guardada).not.toContain(sesion!.value)
  expect(await page.evaluate(() => localStorage.getItem('fixer-demo-v3'))).toBeNull()

  await page.goto('/mi-hogar')
  await expect(page.getByText('Casa', { exact: true }).first()).toBeVisible({ timeout: 30_000 })
})

test('el equipo entra al panel con su teléfono', async ({ page }) => {
  await entrarConCodigo(page, '/equipo/entrar', TELEFONO_EQUIPO)
  await page.waitForURL('**/panel/**', { timeout: 30_000 })
  await expect(page.getByRole('heading').first()).toBeVisible()
})
