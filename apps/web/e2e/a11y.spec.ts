import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import {
  TELEFONO_ROSA,
  crearCliente,
  entrarEquipo,
  entrarProveedor,
  limpiarAlmacen,
} from './utils'

/**
 * Accesibilidad con axe en todas las rutas, por rol y en varios anchos. Incluye el contraste de color
 * (AA). Las páginas públicas se revisan en los 5 anchos de diseño; las de cada rol, en móvil y escritorio.
 */

const ANCHOS_PUBLICOS = [360, 390, 768, 1024, 1440]
const ANCHOS_ROL = [390, 1440]

const PUBLICAS = [
  '/',
  '/precios',
  '/preguntas',
  '/garantia',
  '/politicas',
  '/nosotros',
  '/cobertura',
  '/terminos',
  '/privacidad',
  '/trabaja',
  '/ingresar',
  '/crear-cuenta',
  '/equipo/entrar',
  '/proveedor/entrar',
  '/esta-pagina-no-existe',
]

const CLIENTE = [
  '/mi-hogar',
  '/mi-hogar/casas',
  '/mi-hogar/datos',
  '/mi-hogar/saldo',
  '/mi-hogar/servicios',
  '/mi-hogar/historial',
  '/mi-hogar/avisos',
  '/solicitar',
]

const EQUIPO = [
  '/panel',
  '/panel/resumen',
  '/panel/calendario',
  '/panel/clientes',
  '/panel/proveedores',
  '/panel/postulaciones',
  '/panel/equipo',
  '/panel/bitacora',
  '/panel/conversaciones',
  '/panel/quejas',
  '/panel/facturas',
  '/panel/liquidaciones',
  '/panel/tarifario',
  '/panel/cobertura',
  '/panel/ajustes',
  '/panel/ayuda',
  '/panel/cuenta',
  '/panel/reportes',
  '/panel/solicitudes/nueva',
]

const PERSONAL = [
  '/proveedor',
  '/proveedor/agenda',
  '/proveedor/trabajos',
  '/proveedor/calificaciones',
  '/proveedor/disponibilidad',
  '/proveedor/ganancias',
  '/proveedor/datos',
]

async function revisar(page: Page, ruta: string, ancho: number) {
  await page.setViewportSize({ width: ancho, height: 900 })
  await page.goto(ruta)
  // Espera a que la pantalla termine de cargar datos antes de medir.
  await page.waitForLoadState('networkidle').catch(() => undefined)
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const graves = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  expect(
    graves.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`),
    `${ruta} a ${ancho}px`,
  ).toEqual([])
}

// El servidor de pruebas compila cada página la primera vez: se da margen y se parte por ancho.
test.describe('axe: páginas públicas', () => {
  test.setTimeout(600_000)
  for (const ancho of ANCHOS_PUBLICOS) {
    test(`sin violaciones serias ni de contraste a ${ancho}px`, async ({ page }) => {
      await limpiarAlmacen(page)
      for (const ruta of PUBLICAS) await revisar(page, ruta, ancho)
    })
  }
})

test.describe('axe: cada rol', () => {
  test.setTimeout(900_000)
  test('cliente', async ({ page }) => {
    await limpiarAlmacen(page)
    await crearCliente(page, { nombre: 'Ana Morales', telefono: '55559001' })
    for (const ancho of ANCHOS_ROL) {
      for (const ruta of CLIENTE) await revisar(page, ruta, ancho)
    }
  })

  test('equipo', async ({ page }) => {
    await limpiarAlmacen(page)
    await entrarEquipo(page)
    for (const ancho of ANCHOS_ROL) {
      for (const ruta of EQUIPO) await revisar(page, ruta, ancho)
    }
  })

  test('personal', async ({ page }) => {
    await limpiarAlmacen(page)
    await entrarProveedor(page, TELEFONO_ROSA)
    for (const ancho of ANCHOS_ROL) {
      for (const ruta of PERSONAL) await revisar(page, ruta, ancho)
    }
  })
})
