import { test, expect } from '@playwright/test'
import { TELEFONO_EQUIPO, entrarEquipo, limpiarAlmacen } from './utils'

test.beforeEach(async ({ page }) => {
  await limpiarAlmacen(page)
})

test('ingresar no permite entrar al equipo; equipo/entrar valida el código', async ({ page }) => {
  await page.goto('/ingresar')
  await expect(page.getByRole('tab', { name: /equipo/i })).toHaveCount(0)
  await expect(page.getByText('Equipo Fixer')).toHaveCount(0)

  await page.goto('/panel/resumen')
  await expect(page).toHaveURL(/equipo\/entrar/)

  await page.getByLabel('Teléfono', { exact: true }).fill(TELEFONO_EQUIPO)
  await page.getByRole('button', { name: 'Recibir código' }).click()
  const codigo = (await page.getByTestId('codigo-prueba').textContent())?.trim() ?? ''
  await page.getByLabel('Código de 6 dígitos').fill(codigo === '000000' ? '111111' : '000000')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByText(/no coincide/i).first()).toBeVisible()

  await page.getByLabel('Código de 6 dígitos').fill(codigo)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.waitForURL('**/panel/resumen**')
})

test('sesión de equipo en Mi hogar muestra aviso', async ({ page }) => {
  await entrarEquipo(page)
  await page.goto('/mi-hogar')
  await expect(page.getByText(/Entraste como equipo Fixer/i)).toBeVisible()
})