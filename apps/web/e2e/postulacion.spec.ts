import { test, expect } from '@playwright/test'
import { entrarEquipo, limpiarAlmacen } from './utils'

test('trabaja muestra formulario y el panel tiene postulaciones', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile-chrome', 'Panel en layout de escritorio')
  await limpiarAlmacen(page)
  await page.goto('/trabaja')
  await expect(page.getByLabel('Nombre completo')).toBeVisible()
  await entrarEquipo(page)
  await page.goto('/panel/postulaciones')
  await expect(page.getByText('Postulaciones').first()).toBeVisible()
})