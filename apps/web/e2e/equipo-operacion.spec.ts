import { CLAVE_DATOS_DEMO } from '../src/features/acceso/lib/claves'
import { crearOperacionDemo, type OperacionDemo } from '@fixer/data'
import { expect, test, type Page } from '@playwright/test'
import { MODO_E2E, entrarEquipo, limpiarAlmacen } from './utils'

/*
 * Operación del equipo: calendario de despacho, ficha del cliente, reportes y acciones rápidas
 * (asignar a la sugerida, ficha desde el detalle, elegir varias y atajos). Usa el estado de prueba
 * `crearOperacionDemo` (dos clientes, dos servicios pagados por asignar, uno asignado…).
 */
test.describe.configure({ mode: 'default' })
test.skip(MODO_E2E === 'http', 'La API todavía no tiene la operación del equipo (tanda 3)')

let demo: OperacionDemo

async function cargarOperacion(page: Page) {
  await limpiarAlmacen(page)
  demo = await crearOperacionDemo(new Date().toISOString())
  await page.evaluate(([clave, estado]) => localStorage.setItem(clave, estado), [CLAVE_DATOS_DEMO, JSON.stringify(demo.estado)] as const)
  await page.reload()
  await entrarEquipo(page)
}

test.beforeEach(async ({ page }) => {
  await cargarOperacion(page)
})

test('calendario: lo que falta por asignar se asigna a la sugerida', async ({ page }) => {
  await page.goto('/panel/calendario')
  await expect(page.locator('#contenido').getByRole('heading', { level: 1, name: 'Calendario' })).toBeVisible({ timeout: 30_000 })
  const porAsignar = page.getByRole('region', { name: /Por asignar/ })
  await expect(porAsignar).toBeVisible()
  await porAsignar.getByRole('button', { name: 'Asignar' }).first().click()

  const dialogo = page.getByRole('dialog')
  await expect(dialogo.getByText('Sugerida').first()).toBeVisible({ timeout: 30_000 })
  await dialogo.getByRole('button', { name: /^Asignar a / }).click()
  await expect(page.getByText(/^Asignaste /).first()).toBeVisible()
  await expect(dialogo).toBeHidden()
})

test('calendario: cambia entre día y semana', async ({ page }) => {
  await page.goto('/panel/calendario')
  await expect(page.locator('#contenido').getByRole('heading', { level: 1, name: 'Calendario' })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Día', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Día', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await expect(page.getByRole('button', { name: 'Hoy', exact: true })).toBeEnabled()
})

test('clientes: buscar y abrir la ficha con historial y reclamos', async ({ page }) => {
  await page.goto('/panel/clientes')
  await page.getByLabel('Buscar cliente').fill('Daniel')
  await page.getByRole('link', { name: /Daniel Ortiz/ }).click()
  await page.waitForURL(`**/panel/clientes/${demo.clientes.daniel}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Daniel Ortiz' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('region', { name: 'Historial' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Reclamos' }).getByRole('link')).toHaveCount(1)
})

test('detalle: «Ficha del cliente» abre su ficha', async ({ page }) => {
  await page.goto(`/panel/solicitud/${demo.servicios.porAsignarSofia}`)
  await page.getByRole('link', { name: 'Ficha del cliente' }).click()
  await page.waitForURL(`**/panel/clientes/${demo.clientes.sofia}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Sofía Morales' })).toBeVisible({ timeout: 30_000 })
})

test('reportes: números del periodo y agrupar por semana', async ({ page }) => {
  await page.goto('/panel/reportes')
  await expect(page.locator('#contenido').getByRole('heading', { level: 1, name: 'Reportes' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Ingresos', { exact: true }).first()).toBeVisible()
  await page.getByLabel('Agrupar').selectOption('semana')
  await expect(page.getByRole('region', { name: 'Por periodo' })).toBeVisible()
})

test.describe('solo escritorio', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name === 'mobile-chrome', 'Atajos y selección múltiple son de escritorio')
  })

  test('bandeja: elegir dos y asignarlas a sus sugeridas', async ({ page }) => {
    await page.goto('/panel')
    const lista = page.getByRole('list', { name: 'Solicitudes' })
    await expect(lista).toBeVisible({ timeout: 30_000 })
    const codigo = (id: string) => demo.estado.solicitudes.find((s) => s.id === id)!.codigo
    const sofia = lista.getByRole('checkbox', { name: `Elegir ${codigo(demo.servicios.porAsignarSofia)}` })
    const daniel = lista.getByRole('checkbox', { name: `Elegir ${codigo(demo.servicios.porAsignarDaniel)}` })
    await sofia.check()
    await daniel.check()
    await expect(page.getByText('2 elegidas')).toBeVisible()
    await page.getByRole('button', { name: 'Asignar a las sugeridas' }).click()
    await expect(page.getByText('Asignaste 2 solicitudes.')).toBeVisible({ timeout: 30_000 })
    await expect(sofia).toHaveCount(0)
    await expect(daniel).toHaveCount(0)
  })

  test('atajos: «?» muestra la ayuda y «F» abre la ficha', async ({ page }) => {
    await page.goto(`/panel/solicitud/${demo.servicios.asignadoSofia}`)
    await expect(page.getByRole('link', { name: 'Ficha del cliente' })).toBeVisible({ timeout: 30_000 })
    await page.locator('body').click({ position: { x: 5, y: 5 } })
    await page.keyboard.press('?')
    await expect(page.getByRole('dialog', { name: 'Atajos de teclado' })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.keyboard.press('f')
    await page.waitForURL(`**/panel/clientes/${demo.clientes.sofia}`)
  })
})
