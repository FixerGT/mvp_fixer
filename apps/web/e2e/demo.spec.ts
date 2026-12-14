import { expect, test, type Page } from '@playwright/test'
import { MODO_E2E, limpiarAlmacen } from './utils'

/** Datos de prueba vacíos y sin sesiones guardadas del recorrido. */
async function empezar(page: Page) {
  await limpiarAlmacen(page)
  await page.evaluate(() => {
    localStorage.removeItem('fx-demo-sesiones')
    localStorage.removeItem('fx-demo-escena')
  })
  await page.goto('/demo')
  await expect(page.getByRole('heading', { name: 'Así funciona Fixer', level: 1 })).toBeVisible()
  // La primera escena ya abrió su pantalla.
  await expect(page.locator('iframe')).toBeVisible({ timeout: 30_000 })
}

test.beforeEach(async ({ page }) => {
  await empezar(page)
})

test('«Entrar como Andrea» abre el panel con su cuenta', async ({ page }) => {
  await page.getByRole('button', { name: /Entrar como Andrea/ }).click()
  await page.waitForURL(/\/panel(\/|$|\?)/, { timeout: 30_000 })
  await expect(page).toHaveTitle(/^(Bandeja|Resumen) · Panel de Fixer$/)
  await expect(page.getByRole('button', { name: 'Cuenta de Andrea Ramírez' })).toBeVisible()
  await expect(page).not.toHaveURL(/equipo\/entrar/)
})

test('«Entrar como Gabriela» le crea la cuenta y abre Mi hogar', async ({ page }) => {
  await page.getByRole('button', { name: /Entrar como Gabriela/ }).click()
  await page.waitForURL(/\/mi-hogar$/, { timeout: 30_000 })
  await expect(page).toHaveTitle('Mi hogar · Fixer')
  await expect(page.getByText('Mi casa').first()).toBeVisible({ timeout: 20_000 })
  await expect(page).not.toHaveURL(/ingresar/)
})

test('las escenas abren la pantalla de quien la vive y «Hacerlo por mí» avanza', async ({
  page,
}) => {
  // El recorrido salta de una cuenta a otra con sesiones guardadas en el navegador. Con la API la
  // sesión es una sola cookie httpOnly y no se cambia así: este paseo es solo del mock.
  test.skip(MODO_E2E === 'http', 'El recorrido entre cuentas de /demo es solo del mock')
  const marco = page.locator('iframe')
  await expect(marco).toHaveAttribute('src', /\/crear-cuenta/)
  // La pantalla real se ve dentro del marco (el sitio deja enmarcarse a sí mismo en modo de prueba).
  await expect(page.frameLocator('iframe').locator('h1').first()).toBeVisible({ timeout: 30_000 })

  await page.getByRole('button', { name: 'Hacerlo por mí' }).click()
  await expect(page.getByText(/Gabriela creó su cuenta/)).toBeVisible({ timeout: 20_000 })
  await expect(marco).toHaveAttribute('src', '/mi-hogar', { timeout: 20_000 })

  await page.getByRole('button', { name: 'Siguiente escena' }).click()
  await expect(marco).toHaveAttribute('src', '/solicitar', { timeout: 20_000 })
  await page.getByRole('button', { name: 'Hacerlo por mí' }).click()
  await expect(page.getByText(/Gabriela pidió FX-\d+ para mañana/)).toBeVisible({ timeout: 20_000 })
  await expect(marco).toHaveAttribute('src', /\/mi-hogar\/servicios\//, { timeout: 20_000 })

  // La escena del equipo abre el detalle en el panel con la cuenta de Lucía.
  await page.getByRole('button', { name: 'Siguiente escena' }).click()
  await expect(marco).toHaveAttribute('src', /\/panel\/solicitud\//, { timeout: 20_000 })
  await expect(page.getByText('Lucía Pérez · Equipo · atiende solicitudes')).toBeVisible()
  // El panel cargó con la sesión de Lucía (sin sesión, la protección la manda a la entrada).
  await expect(
    page
      .frameLocator('iframe')
      .getByText(/FX-\d+/)
      .first(),
  ).toBeAttached({
    timeout: 30_000,
  })
  await expect(page.frameLocator('iframe').getByLabel('Teléfono', { exact: true })).toHaveCount(0)
})

test('«Todas las pantallas» lista las rutas por rol', async ({ page }) => {
  const lista = page.getByRole('region', { name: 'Todas las pantallas' })
  for (const grupo of ['Sin cuenta', 'Cliente', 'Personal', 'Equipo', 'Recorrido']) {
    await expect(lista.getByRole('heading', { name: grupo, exact: true })).toBeVisible()
  }
  await expect(lista.getByRole('link', { name: '/panel/bitacora' })).toBeVisible()
  await expect(lista.getByRole('link', { name: '/proveedor/servicio/[id]' })).toBeVisible()
})
