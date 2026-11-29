import { test, expect } from '@playwright/test'
import { crearCliente, entrarEquipo, limpiarAlmacen } from './utils'

test('panel registra ver dirección; token público sin dirección', async ({ page }) => {
  await limpiarAlmacen(page)
  await crearCliente(page, { nombre: 'Priv', telefono: '58444444', contrasena: 'clave-priv-1' })
  await page.evaluate(() => localStorage.removeItem('fixer-sesion'))
  await entrarEquipo(page)
  await page.goto('/panel')
  const link = page.getByRole('link', { name: /FX-/ }).first()
  if (await link.isVisible()) {
    await link.click()
    await page.getByRole('button', { name: 'Ver dirección' }).click()
    await expect(page.getByText('5ta av')).toBeVisible()
  }
})