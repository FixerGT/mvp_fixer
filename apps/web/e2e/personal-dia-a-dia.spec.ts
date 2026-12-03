import { expect, test } from '@playwright/test'
import { TELEFONO_ROSA, entrarProveedor, limpiarAlmacen } from './utils'

/*
 * Día a día del personal: inicio con accesos, agenda, ganancias, calificaciones y
 * disponibilidad (pausar y reanudar). Corre en teléfono y escritorio.
 */
test.describe.configure({ mode: 'default' })

test.beforeEach(async ({ page }) => {
  await limpiarAlmacen(page)
  await entrarProveedor(page, TELEFONO_ROSA)
  await page.waitForURL('**/proveedor', { timeout: 60_000 })
})

test('el inicio lleva a agenda, ganancias, calificaciones y disponibilidad', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible({ timeout: 30_000 })

  const destinos = [
    { enlace: /Agenda/, ruta: '**/proveedor/agenda', titulo: 'Agenda' },
    { enlace: /Ganancias/, ruta: '**/proveedor/ganancias', titulo: 'Ganancias' },
    { enlace: /Calificaciones/, ruta: '**/proveedor/calificaciones', titulo: 'Calificaciones' },
    { enlace: /Disponibilidad/, ruta: '**/proveedor/disponibilidad', titulo: 'Disponibilidad' },
  ]
  for (const d of destinos) {
    await page.goto('/proveedor')
    await page.getByRole('main').getByRole('link', { name: d.enlace }).first().click()
    await page.waitForURL(d.ruta, { timeout: 30_000 })
    await expect(page.getByRole('heading', { level: 1, name: d.titulo })).toBeVisible({ timeout: 30_000 })
  }
})

test('pausar trabajos se ve en el inicio y se puede reanudar', async ({ page }) => {
  await page.goto('/proveedor/disponibilidad')
  const interruptor = page.getByRole('switch', { name: 'Pausar trabajos' })
  await expect(interruptor).toHaveAttribute('aria-checked', 'false', { timeout: 30_000 })
  await interruptor.click()
  await expect(page.getByText('Pausaste tus trabajos.')).toBeVisible()
  await expect(interruptor).toHaveAttribute('aria-checked', 'true')

  await page.goto('/proveedor')
  await expect(page.getByText('Tus trabajos están en pausa')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('link', { name: 'Reanudar' }).click()
  await page.waitForURL('**/proveedor/disponibilidad', { timeout: 30_000 })
  await page.getByRole('switch', { name: 'Pausar trabajos' }).click()
  await expect(page.getByText('Listo, otra vez te ofrecemos trabajos.')).toBeVisible()
  await page.goto('/proveedor')
  await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Tus trabajos están en pausa')).toBeHidden()
})

test('/proveedor tiene un solo botón principal', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible({ timeout: 30_000 })
  // El botón principal es el único con la sombra añil («el clic»).
  const principales = await page.locator('main [class*="0_4px_0_var(--anil-d)"]').count()
  expect(principales).toBeLessThanOrEqual(1)
})
