import { test, expect } from '@playwright/test'
import { entrarEquipo, entrarProveedor, limpiarAlmacen, fotoFalsa } from './utils'

test('trabaja muestra formulario', async ({ page }) => {
  await limpiarAlmacen(page)
  await page.goto('/trabaja')
  await expect(page.getByLabel('Nombre completo')).toBeVisible()
})

test('postulación aprobada puede entrar como proveedor', async ({ page }, testInfo) => {
  // El tablero de postulaciones del panel usa layout de escritorio (kanban + detalle lado a lado).
  test.skip(testInfo.project.name === 'mobile-chrome', 'Aprobación en panel: layout de escritorio')

  await limpiarAlmacen(page)
  const tel = '55559988'
  await page.goto('/trabaja')
  await page.getByLabel('Nombre completo').fill('Postulante E2E')
  await page.getByLabel('Teléfono o WhatsApp').fill(tel)
  await page.getByLabel('Municipio donde resides').selectOption('mixco')
  await page.getByLabel('Experiencia').selectOption({ index: 1 })
  await page.getByRole('checkbox', { name: /Mañana 8:00/i }).check()
  await page.getByLabel('Cuéntanos sobre ti').fill('Tengo experiencia en limpieza residencial en Mixco.')
  await page.locator('input[type="file"]').first().setInputFiles(fotoFalsa())
  await page.getByRole('checkbox').filter({ hasText: /privacidad/i }).check()
  await page.getByRole('button', { name: 'Enviar postulación' }).click()
  await expect(page.getByText(/PO-/i)).toBeVisible({ timeout: 15_000 })

  await entrarEquipo(page)
  await page.goto('/panel/postulaciones')
  await page.getByRole('button', { name: /Postulante E2E/i }).click()
  await page.getByRole('button', { name: 'Pasar a revisión' }).click()
  await page.getByRole('button', { name: 'Agendar entrevista' }).click()
  await page.getByRole('button', { name: 'Aprobar' }).click()
  await expect(page.getByText(/Ya es parte del equipo/i)).toBeVisible({ timeout: 15_000 })

  await page.evaluate(() => localStorage.removeItem('fixer-sesion'))
  await entrarProveedor(page, tel)
  await expect(page.getByText('Sin servicios por ahora')).toBeVisible()
})