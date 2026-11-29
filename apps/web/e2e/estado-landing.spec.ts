import { test, expect } from '@playwright/test'
import { limpiarAlmacen } from './utils'

test.beforeEach(async ({ page }) => {
  await limpiarAlmacen(page)
})

test('volver de /trabaja deja el hero de cliente', async ({ page }) => {
  await page.goto('/trabaja')
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tu casa, resuelta')
  await expect(page.getByRole('link', { name: 'Crear cuenta' }).first()).toBeVisible()
})

test('con sesión de equipo el CTA de landing sigue siendo de cliente', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile-chrome', 'CTA principal en barra móvil aparte')
  await page.goto('/equipo/entrar')
  await page.locator('#equipo-pin').fill('1234')
  await page.getByRole('button', { name: 'Entrar al panel' }).click()
  await page.goto('/')
  await expect(page.getByText('Trabaja con Fixer').first()).toBeVisible()
  const ctaPrincipal = page.getByRole('link', { name: 'Crear cuenta' }).first()
  await expect(ctaPrincipal).toBeVisible()
  await expect(ctaPrincipal).not.toHaveText(/Trabaja con Fixer/i)
})