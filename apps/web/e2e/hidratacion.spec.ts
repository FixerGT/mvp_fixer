import { test, expect, type Page } from '@playwright/test'
import {
  TELEFONO_ROSA,
  cerrarSesion,
  crearCliente,
  entrarCliente,
  entrarEquipo,
  entrarProveedor,
  limpiarAlmacen,
} from './utils'

/*
 * Ninguna pantalla puede avisar de diferencias entre el HTML del servidor y el primer render del
 * navegador. Cada ruta se abre con una carga completa (así React hidrata) sin sesión y con sesión
 * de cliente, de personal y de equipo: las pantallas con sesión se renderizan ocultas en el
 * servidor (`SegmentoProtegido`), así que ahí también se hidrata.
 */

const HIDRATACION =
  /hydrat|did not match|didn't match|server rendered (html|text)|server-rendered|Expected server HTML|is unrecognized in this browser/i

const PUBLICAS = [
  '/',
  '/ingresar',
  '/crear-cuenta',
  '/trabaja',
  '/proveedor/entrar',
  '/equipo/entrar',
  '/terminos',
  '/privacidad',
  '/sin-conexion',
]
const CLIENTE = ['/', '/mi-hogar', '/mi-hogar/datos', '/mi-hogar/casas/nueva', '/solicitar', '/ingresar', '/crear-cuenta']
const PERSONAL = ['/', '/proveedor', '/proveedor/servicio/no-existe', '/proveedor/entrar']
const EQUIPO = [
  '/',
  '/panel',
  '/panel/resumen',
  '/panel/solicitudes/nueva',
  '/panel/solicitud/no-existe',
  '/panel/postulaciones',
  '/panel/proveedores',
  '/panel/bitacora',
  '/panel/equipo',
  '/panel/ajustes',
  '/panel/ayuda',
  '/mi-hogar',
]

/** Cliente de las pruebas de hidratación (no existe en la semilla: se crea al empezar). */
const TELEFONO_CLIENTE = '41230011'
/** Andrea (equipo) y Rosa (personal) sí vienen en la semilla. */
const TELEFONO_EQUIPO = '55550201'

function vigilarConsola(page: Page) {
  const errores: string[] = []
  page.on('console', (m) => {
    if ((m.type() === 'error' || m.type() === 'warning') && HIDRATACION.test(m.text())) {
      errores.push(`${page.url()} → ${m.text().slice(0, 400)}`)
    }
  })
  page.on('pageerror', (e) => {
    if (HIDRATACION.test(e.message)) errores.push(`${page.url()} → ${e.message.slice(0, 400)}`)
  })
  return errores
}

async function recorrer(page: Page, rutas: string[]) {
  for (const ruta of rutas) {
    await page.goto(ruta)
    // Hidratar y dejar que corran los efectos (y que avisen, si algo no coincide).
    await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {})
    await page.waitForTimeout(300)
  }
}

test('ninguna pantalla avisa de errores de hidratación, con y sin sesión', async ({ page }) => {
  test.setTimeout(300_000)
  const errores = vigilarConsola(page)

  await limpiarAlmacen(page)
  await recorrer(page, PUBLICAS)

  await crearCliente(page, { nombre: 'Clara Hidrata', telefono: TELEFONO_CLIENTE })
  await entrarCliente(page, TELEFONO_CLIENTE)
  await recorrer(page, CLIENTE)

  await cerrarSesion(page)
  await entrarProveedor(page, TELEFONO_ROSA)
  await recorrer(page, PERSONAL)

  await cerrarSesion(page)
  await entrarEquipo(page, TELEFONO_EQUIPO)
  await recorrer(page, EQUIPO)

  expect(errores, errores.join('\n\n')).toEqual([])
})

test('las extensiones que agregan atributos a <html> o <body> no provocan avisos', async ({ page }) => {
  const errores = vigilarConsola(page)
  // Como hacen algunos correctores, gestores de contraseñas o selectores de color: era el aviso
  // «some attributes of the server rendered HTML didn't match the client properties».
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.setAttribute('data-lt-installed', 'true')
      document.body.setAttribute('cz-shortcut-listen', 'true')
    })
  })
  await recorrer(page, ['/', '/ingresar', '/crear-cuenta', '/mi-hogar', '/panel/resumen'])
  expect(errores, errores.join('\n\n')).toEqual([])
})
