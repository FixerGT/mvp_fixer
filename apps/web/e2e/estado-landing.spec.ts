import { test, expect } from '@playwright/test'
import { TELEFONO_ROSA, entrarEquipo, entrarProveedor, limpiarAlmacen } from './utils'

test.beforeEach(async ({ page }) => {
  await limpiarAlmacen(page)
})

test('volver de /trabaja deja el hero de cliente', async ({ page }) => {
  await page.goto('/trabaja')
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tu casa, resuelta')
  await expect(page.getByRole('link', { name: 'Crear cuenta' }).first()).toBeVisible()
})

test('con sesión de equipo la portada lleva al panel y no ofrece crear cuenta', async ({ page }) => {
  await entrarEquipo(page)
  await page.goto('/')
  const panel = page.getByRole('link', { name: 'Ir al panel' }).first()
  await expect(panel).toBeVisible()
  await expect(panel).toHaveAttribute('href', '/panel')
  await expect(page.getByRole('link', { name: 'Crear cuenta' })).toHaveCount(0)

  // El selector de rol no cambia lo suyo.
  await page.getByRole('tab', { name: 'Quiero dar servicio' }).click()
  await expect(page.getByRole('link', { name: 'Ir al panel' }).first()).toBeVisible()
  // Los botones de acceso de la portada no ofrecen postularse a quien ya es del equipo (el enlace «Postularme como personal» de la sección es otro).
  await expect(page.getByRole('link', { name: 'Postularme', exact: true })).toHaveCount(0)
})

test('con sesión de personal la portada lleva a sus servicios', async ({ page }) => {
  await entrarProveedor(page, TELEFONO_ROSA)
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Mis servicios' }).first()).toHaveAttribute('href', '/proveedor')
  await expect(page.getByRole('link', { name: 'Crear cuenta' })).toHaveCount(0)
})
