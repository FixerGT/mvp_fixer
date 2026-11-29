import type { Page } from '@playwright/test'
import { USUARIOS_DEMO } from '@fixer/data'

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

/** Teléfono de Andrea Ramírez (admin) en la semilla. */
export const TELEFONO_EQUIPO = USUARIOS_DEMO.find((u) => u.rol === 'admin')!.telefono

/**
 * Entra con teléfono + código. El código de prueba aparece en pantalla porque el servidor de
 * las pruebas corre con NEXT_PUBLIC_FIXER_MOCK=1.
 */
export async function entrarConCodigo(page: Page, ruta: string, telefono: string) {
  await page.goto(ruta)
  await page.getByLabel('Teléfono', { exact: true }).fill(telefono)
  await page.getByRole('button', { name: 'Recibir código' }).click()
  const codigo = (await page.getByTestId('codigo-prueba').textContent())?.trim()
  if (!codigo) throw new Error('Sin código de prueba en pantalla')
  await page.getByLabel('Código de 6 dígitos').fill(codigo)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
}

/** Crea la cuenta: teléfono → código → nombre → primera casa. `contrasena` ya no se usa. */
export async function crearCliente(
  page: Page,
  datos: { nombre: string; telefono: string; contrasena?: string },
) {
  await entrarConCodigo(page, '/ingresar?modo=crear', datos.telefono)
  await page.getByLabel('Tu nombre').fill(datos.nombre)
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Nombre corto').waitFor({ state: 'visible', timeout: 15_000 })
  await page.getByLabel('Nombre corto').fill('Casa')
  await page.getByLabel('Dirección').fill('5ta av 12-34, Zona 10')
  await page.getByLabel('Referencias').fill('Casa blanca')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await page.waitForURL('**/solicitar**', { timeout: 30_000 })
}

export async function entrarEquipo(page: Page, telefono = TELEFONO_EQUIPO) {
  await entrarConCodigo(page, '/equipo/entrar', telefono)
  await page.waitForURL('**/panel/**')
}

export async function entrarProveedor(page: Page, telefono: string) {
  await entrarConCodigo(page, '/proveedor/entrar', telefono)
  await page.waitForURL('**/proveedor**')
}

export async function cerrarSesionCliente(page: Page) {
  await page.getByRole('navigation', { name: 'Tu cuenta' }).getByRole('button', { name: 'Salir' }).click()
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

/** El tercer argumento (contraseña) ya no se usa; se acepta para no tocar las pruebas largas. */
export async function entrarCliente(
  page: Page,
  telefono: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- las pruebas largas aún pasan la contraseña
  ..._sinUso: unknown[]
) {
  await entrarConCodigo(page, '/ingresar', telefono)
  await page.waitForURL('**/mi-hogar**', { timeout: 30_000 })
}