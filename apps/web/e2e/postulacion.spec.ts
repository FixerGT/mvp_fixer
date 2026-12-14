import { test, expect } from '@playwright/test'
import { entrarEquipo, entrarProveedor, limpiarAlmacen, fotoFalsa } from './utils'

test('trabaja muestra formulario', async ({ page }) => {
  await limpiarAlmacen(page)
  await page.goto('/trabaja')
  await expect(page.getByLabel('Nombre completo')).toBeVisible()
})

test('postulación aprobada puede entrar como proveedor', async ({ page }) => {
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
  // El nombre accesible es todo el texto de la etiqueta (con enlaces): se busca por su inicio.
  await page.getByRole('checkbox', { name: /Autorizo el uso de mis datos/i }).check()
  await page.getByRole('button', { name: 'Enviar postulación' }).click()
  await expect(page.getByText(/PO-/i)).toBeVisible({ timeout: 15_000 })

  await entrarEquipo(page)
  await page.goto('/panel/postulaciones')
  await page.getByRole('button', { name: /Postulante E2E/i }).click()
  await page.getByRole('button', { name: 'Pasar a revisión' }).click()
  await page.getByRole('button', { name: 'Agendar entrevista' }).click()
  // Sin los 7 puntos de verificación aprobados no se puede aprobar: se revisan uno por uno.
  for (let i = 0; i < 7; i++) {
    const pendientes = page.locator('li').filter({ has: page.getByText('Pendiente', { exact: true }) })
    await expect(pendientes).toHaveCount(7 - i, { timeout: 10_000 })
    await pendientes.getByRole('button', { name: 'Revisar' }).first().click()
    const referencias = page.getByLabel(/Referencias confirmadas/)
    if (await referencias.isVisible().catch(() => false)) await referencias.fill('2')
    const abierto = page.locator('li').filter({ has: page.getByLabel(/^Nota/) })
    await abierto.getByRole('button', { name: 'Aprobar' }).click()
  }
  await page.getByRole('button', { name: 'Aprobar' }).click()
  await expect(page.getByText(/Ya es parte del equipo/i)).toBeVisible({ timeout: 15_000 })

  await page.evaluate(() => localStorage.removeItem('fixer-sesion'))
  await entrarProveedor(page, tel)
  await expect(page.getByText('Sin servicios por ahora')).toBeVisible()
})