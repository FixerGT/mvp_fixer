import { test, expect } from '@playwright/test'
import { limpiarAlmacen } from './utils'

test.beforeEach(async ({ page }) => {
  await limpiarAlmacen(page)
})

test('ingresar no permite entrar al equipo; equipo/entrar valida PIN', async ({ page }) => {
  await page.goto('/ingresar')
  await expect(page.getByRole('tab', { name: /equipo/i })).toHaveCount(0)
  await expect(page.getByText('Equipo Fixer')).toHaveCount(0)

  await page.goto('/panel/resumen')
  await expect(page).toHaveURL(/equipo\/entrar/)

  await page.locator('#equipo-pin').fill('0000')
  await page.getByRole('button', { name: 'Entrar al panel' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'PIN incorrecto' }).first()).toBeVisible()

  await page.locator('#equipo-pin').fill('1234')
  await page.getByRole('button', { name: 'Entrar al panel' }).click()
  await page.waitForURL('**/panel/resumen**')
})

test('sesión de equipo en Mi hogar muestra aviso', async ({ page }) => {
  await page.goto('/equipo/entrar')
  await page.locator('#equipo-pin').fill('1234')
  await page.getByRole('button', { name: 'Entrar al panel' }).click()
  await page.waitForURL('**/panel/**')
  await page.goto('/mi-hogar')
  await expect(page.getByText(/Entraste como equipo Fixer/i)).toBeVisible()
})