import { test, expect } from '@playwright/test'
import { limpiarAlmacen } from './utils'

test('cerrar sesión limpia el borrador de solicitud', async ({ page }) => {
  await limpiarAlmacen(page)
  await page.goto('/solicitar')
  await page.evaluate(() => {
    localStorage.setItem(
      'fixer-solicitud-borrador:cliente:demo',
      JSON.stringify({ paso: 1, borrador: { hogarId: 'x', items: [] } }),
    )
  })
  await page.goto('/')
  await page.evaluate(() => localStorage.removeItem('fixer-sesion'))
  await limpiarAlmacen(page)
  const queda = await page.evaluate(() =>
    Object.keys(localStorage).some((k) => k.includes('fixer-solicitud-borrador')),
  )
  expect(queda).toBe(false)
})