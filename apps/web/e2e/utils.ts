import type { Page } from '@playwright/test'
import { PIN_DEMO_EQUIPO } from '@fixer/domain'

const CLAVES_NAVEGADOR = ['fixer-demo-v3', 'fixer-panel-sidebar', 'fx-intro']

/** Vacía datos de cuenta y mock; conserva preferencias del panel. */
export async function limpiarAlmacen(page: Page) {
  await page.goto('/')
  await page.evaluate((keep) => {
    delete (globalThis as { __FIXER_RELOJ?: () => string }).__FIXER_RELOJ
    const keys = [...Object.keys(localStorage)]
    for (const k of keys) {
      if (k.startsWith('fixer-') && !keep.includes(k)) localStorage.removeItem(k)
    }
    localStorage.removeItem('fixer-sesion')
    for (const k of Object.keys(sessionStorage)) {
      if (k.startsWith('fixer-')) sessionStorage.removeItem(k)
    }
  }, CLAVES_NAVEGADOR)
  await page.reload()
}

const JPG_1K = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDAREAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAUGB//EABQBAQAAAAAAAAAAAAAAAAAAAAD/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGfAP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEABj8Cf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8hf//Z',
  'base64',
)

export function fotoFalsa() {
  return {
    name: 'foto-e2e.jpg',
    mimeType: 'image/jpeg',
    buffer: JPG_1K,
  }
}

export async function crearCliente(
  page: Page,
  datos: { nombre: string; telefono: string; contrasena: string },
) {
  await page.goto('/ingresar?modo=crear')
  await page.getByLabel('Nombre').fill(datos.nombre)
  await page.getByLabel('Teléfono', { exact: true }).fill(datos.telefono)
  await page.getByLabel('Contraseña', { exact: true }).fill(datos.contrasena)
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Nombre corto').waitFor({ state: 'visible', timeout: 15_000 })
  await page.getByLabel('Nombre corto').fill('Casa')
  await page.getByLabel('Dirección').fill('5ta av 12-34, Zona 10')
  await page.getByLabel('Referencias').fill('Casa blanca')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await page.waitForURL('**/solicitar**', { timeout: 30_000 })
}

export async function entrarEquipo(page: Page, pin = PIN_DEMO_EQUIPO) {
  await page.goto('/equipo/entrar')
  await page.locator('#equipo-pin').fill(pin)
  await page.getByRole('button', { name: 'Entrar al panel' }).click()
  await page.waitForURL('**/panel/**')
}

export async function entrarProveedor(page: Page, telefono: string) {
  await page.goto('/proveedor/entrar')
  await page.getByLabel('Teléfono').fill(telefono)
  await page.getByRole('button', { name: 'Recibir código' }).click()
  const codigo = await page
    .locator('text=Código de prueba:')
    .locator('span')
    .textContent()
  if (!codigo) throw new Error('Sin código mock en pantalla de proveedor')
  await page.locator('input[inputMode="numeric"][maxlength="6"]').fill(codigo.trim())
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('**/proveedor**')
}

export async function cerrarSesionCliente(page: Page) {
  await page.getByRole('button', { name: /Menú/i }).click()
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click()
}

export async function cerrarSesion(page: Page) {
  await page.evaluate(() => {
    localStorage.removeItem('fixer-sesion')
    window.dispatchEvent(new Event('fixer-sesion-cambio'))
  })
}

/** Fija el reloj del mock en el navegador (sin congelar timers de Playwright). */
export async function fijarReloj(page: Page, iso: string) {
  await page.evaluate((t) => {
    ;(globalThis as { __FIXER_RELOJ?: () => string }).__FIXER_RELOJ = () => t
  }, iso)
}

export async function entrarCliente(page: Page, telefono: string, contrasena: string) {
  await page.goto('/ingresar')
  await page.getByLabel('Teléfono', { exact: true }).fill(telefono)
  await page.getByLabel('Contraseña', { exact: true }).fill(contrasena)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('**/mi-hogar**', { timeout: 30_000 })
}