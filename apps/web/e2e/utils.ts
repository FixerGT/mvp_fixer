import type { Cookie, Locator, Page } from '@playwright/test'
import { USUARIOS_DEMO } from '@fixer/data'
import { CLAVE_DATOS_DEMO } from '../src/features/acceso/lib/claves'

const CLAVES_NAVEGADOR = [CLAVE_DATOS_DEMO, 'fixer-panel-sidebar', 'fx-intro']

/**
 * `mock` (por defecto): los datos viven en el navegador. `http` (playwright.http.config.ts): la web
 * habla con la API, que corre en modo de pruebas (base en memoria, hora por cabecera y rutas
 * /v1/pruebas/* para volver a la semilla y leer el estado guardado).
 */
export const MODO_E2E: 'mock' | 'http' = process.env.FIXER_E2E_MODO === 'http' ? 'http' : 'mock'
export const API_E2E = process.env.FIXER_E2E_API_URL ?? 'http://127.0.0.1:3612'
const COOKIE_SESION = 'fixer_sesion'

/** Lo que guardó Fixer, sin filtros: en el mock, `localStorage`; con la API, /v1/pruebas/estado. */
export interface EstadoGuardado {
  solicitudes?: Array<{
    id: string
    codigo: string
    verificacion: { qrToken?: string; llegada?: { ubicacion?: { distanciaM: number | null } } }
  }>
  posicionesEnCamino?: Record<string, unknown>
  bitacora?: Array<{ accion: string; entidadId: string; despues: unknown }>
}

export async function estadoGuardado(page: Page): Promise<EstadoGuardado> {
  if (MODO_E2E === 'http') {
    const r = await page.request.get(`${API_E2E}/v1/pruebas/estado`)
    if (!r.ok()) throw new Error(`Sin estado de la API: ${r.status()}`)
    return ((await r.json()) as { valor: EstadoGuardado }).valor
  }
  return page.evaluate(
    (clave) => JSON.parse(localStorage.getItem(clave) ?? '{}') as EstadoGuardado,
    CLAVE_DATOS_DEMO,
  )
}

/*
 * Sesiones guardadas por página. Entre códigos de la misma entrada hay espera (reloj fijo en
 * pruebas), así que los flujos largos entran una sola vez por cuenta y después solo cambian
 * la sesión guardada.
 */
const sesiones = new WeakMap<Page, Map<string, { local: string; cookie: Cookie | null }>>()

/** Vacía datos de cuenta y mock; conserva preferencias del panel. */
export async function limpiarAlmacen(page: Page) {
  sesiones.delete(page)
  if (MODO_E2E === 'http') {
    const r = await page.request.post(`${API_E2E}/v1/pruebas/reiniciar`, { data: {} })
    if (!r.ok()) throw new Error(`No se pudo reiniciar la API: ${r.status()}`)
    await page.context().clearCookies()
  }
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

/**
 * Pone fotos en un campo de archivo como si se acabaran de tomar con el reloj fijado.
 * `setInputFiles` les pone la hora real de la máquina, y Fixer rechaza fotos que no son
 * del momento («Toma la foto en este momento»).
 */
export async function subirFotosDelMomento(locator: Locator, cantidad = 1) {
  await locator.evaluate(
    (input, { b64, n }) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const dt = new DataTransfer()
      for (let i = 0; i < n; i++) {
        dt.items.add(new File([bytes], `foto-e2e-${i}.jpg`, { type: 'image/jpeg', lastModified: Date.now() }))
      }
      const campo = input as HTMLInputElement
      campo.files = dt.files
      campo.dispatchEvent(new Event('input', { bubbles: true }))
      campo.dispatchEvent(new Event('change', { bubbles: true }))
    },
    { b64: JPG_1K.toString('base64'), n: cantidad },
  )
}

/** Teléfono de Andrea Ramírez (admin) en la semilla. */
export const TELEFONO_EQUIPO = USUARIOS_DEMO.find((u) => u.rol === 'admin')!.telefono

/** Rosa Méndez, proveedora aprobada en la semilla. */
export const TELEFONO_ROSA = '55550101'

/**
 * Entra con teléfono + código. El código de prueba aparece en pantalla porque el servidor de
 * las pruebas corre con NEXT_PUBLIC_FIXER_MOCK=1.
 */
export async function entrarConCodigo(page: Page, ruta: string | null, telefono: string) {
  if (ruta) await page.goto(ruta)
  await pedirYEscribirCodigo(page, telefono)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
}

/**
 * Pide el código en la pantalla de entrada que está a la vista y lo escribe.
 * Filtra por visibles: Next guarda ocultas las pantallas anteriores (para volver con Atrás) y
 * `getByLabel` / `getByTestId` también encuentran lo oculto.
 */
export async function pedirYEscribirCodigo(page: Page, telefono: string) {
  await page.getByLabel('Teléfono', { exact: true }).filter({ visible: true }).fill(telefono)
  await page.getByRole('button', { name: 'Recibir código' }).click()
  const codigo = (await page.getByTestId('codigo-prueba').filter({ visible: true }).textContent())?.trim()
  if (!codigo) throw new Error('Sin código de prueba en pantalla')
  await page.getByLabel('Código de 6 dígitos').filter({ visible: true }).fill(codigo)
}

function sesionesDe(page: Page) {
  let m = sesiones.get(page)
  if (!m) {
    m = new Map()
    sesiones.set(page, m)
  }
  return m
}

async function recordarSesion(page: Page, telefono: string) {
  // Con la API, entrar tarda un viaje de red: se espera a que la sesión quede guardada.
  // Si la página navega mientras tanto, se vuelve a intentar.
  let crudo: string | null = null
  const limite = Date.now() + 30_000
  while (!crudo && Date.now() < limite) {
    crudo = await page.evaluate(() => localStorage.getItem('fixer-sesion')).catch(() => null)
    if (!crudo) await page.waitForTimeout(200)
  }
  if (!crudo) throw new Error(`Sin sesión después de entrar con ${telefono}`)
  // Con la API, la sesión de verdad es la cookie httpOnly: se guarda también para retomarla.
  const cookie =
    MODO_E2E === 'http'
      ? ((await page.context().cookies()).find((c) => c.name === COOKIE_SESION) ?? null)
      : null
  if (MODO_E2E === 'http' && !cookie) throw new Error(`Sin cookie después de entrar con ${telefono}`)
  sesionesDe(page).set(telefono, { local: crudo, cookie })
}

/** Si ya hay sesión guardada de ese teléfono, la vuelve a poner y abre `destino`. */
async function retomarSesion(page: Page, telefono: string, destino: string) {
  const guardada = sesionesDe(page).get(telefono)
  if (!guardada) return false
  if (guardada.cookie) await page.context().addCookies([guardada.cookie])
  await page.evaluate((s) => {
    localStorage.setItem('fixer-sesion', s)
    window.dispatchEvent(new Event('fixer-sesion-cambio'))
  }, guardada.local)
  await page.goto(destino)
  return true
}

/** Crea la cuenta: teléfono → código → nombre → primera casa. `contrasena` ya no se usa. */
export async function crearCliente(
  page: Page,
  datos: { nombre: string; telefono: string; contrasena?: string },
  /** Pasos extra en el formulario de la casa antes de crear la cuenta (p. ej. fijar el pin). */
  antesDeCrear?: (page: Page) => Promise<void>,
) {
  await entrarConCodigo(page, '/crear-cuenta', datos.telefono)
  await page.getByLabel('Tu nombre').fill(datos.nombre)
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Nombre corto').waitFor({ state: 'visible', timeout: 15_000 })
  await page.getByLabel('Nombre corto').fill('Casa')
  // El alta pide la casa en tres pasos: cómo es, dónde está y cómo se entra.
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Dirección').waitFor({ state: 'visible', timeout: 15_000 })
  await page.getByLabel('Dirección').fill('5ta av 12-34, Zona 10')
  // Solo se puede pedir servicio en las zonas cubiertas: la 10 lo está.
  await page.getByLabel('Zona (opcional)').fill('10')
  await page.getByLabel('Referencias').fill('Casa blanca')
  await page.getByRole('button', { name: 'Continuar' }).click()
  if (antesDeCrear) await antesDeCrear(page)
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await page.waitForURL('**/solicitar**', { timeout: 30_000 })
  await recordarSesion(page, datos.telefono)
}

export async function entrarEquipo(page: Page, telefono = TELEFONO_EQUIPO) {
  if (await retomarSesion(page, telefono, '/panel/resumen')) return
  await entrarConCodigo(page, '/equipo/entrar', telefono)
  await page.waitForURL('**/panel/**')
  await recordarSesion(page, telefono)
}

export async function entrarProveedor(page: Page, telefono: string) {
  if (await retomarSesion(page, telefono, '/proveedor')) return
  await entrarConCodigo(page, '/proveedor/entrar', telefono)
  // '**/proveedor**' también acepta /proveedor/entrar: se espera a salir de la entrada.
  await page.waitForURL((u) => u.pathname.startsWith('/proveedor') && !u.pathname.startsWith('/proveedor/entrar'))
  await recordarSesion(page, telefono)
}

/** El tercer argumento (contraseña) ya no se usa; se acepta para no tocar las pruebas largas. */
export async function entrarCliente(
  page: Page,
  telefono: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- las pruebas largas aún pasan la contraseña
  ..._sinUso: unknown[]
) {
  if (await retomarSesion(page, telefono, '/mi-hogar')) return
  await entrarConCodigo(page, '/ingresar', telefono)
  await page.waitForURL('**/mi-hogar**', { timeout: 30_000 })
  await recordarSesion(page, telefono)
}

/** Quita la sesión del navegador sin cerrarla en el mock: se puede retomar después. */
export async function cerrarSesion(page: Page) {
  if (MODO_E2E === 'http') await page.context().clearCookies({ name: COOKIE_SESION })
  await page.evaluate(() => {
    localStorage.removeItem('fixer-sesion')
    window.dispatchEvent(new Event('fixer-sesion-cambio'))
  })
}

/**
 * Fija la hora del navegador para el resto de la prueba, también después de recargar o navegar:
 * - `page.clock.setFixedTime` cambia `Date` en todas las pantallas (lista de hoy del personal,
 *   hora de llegada, vencimiento de la sesión) sin congelar los temporizadores;
 * - `__FIXER_RELOJ` es el reloj del mock (`repositorio.ts`); se fija en cada documento nuevo
 *   con `addInitScript`, y el último que se registra gana.
 */
export async function fijarReloj(page: Page, iso: string) {
  await page.clock.setFixedTime(iso)
  await page.addInitScript((t) => {
    ;(globalThis as { __FIXER_RELOJ?: () => string }).__FIXER_RELOJ = () => t
  }, iso)
  await page.evaluate((t) => {
    ;(globalThis as { __FIXER_RELOJ?: () => string }).__FIXER_RELOJ = () => t
  }, iso)
}
