import { test, expect, type Page } from '@playwright/test'
import { TELEFONO_ROSA, cerrarSesion, crearCliente, entrarEquipo, entrarProveedor, limpiarAlmacen } from './utils'

/*
 * Ningún scroll horizontal a 360 px (el teléfono más angosto que cuidamos).
 * En un teléfono, si algo se sale, el navegador agranda el área de la página en vez de cortar:
 * por eso se compara con 360 y no con `innerWidth`.
 */
const ANCHO = 360

async function sinScrollHorizontal(page: Page, ruta: string) {
  await page.goto(ruta)
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {})
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(ancho, `${ruta} mide ${ancho} px de ancho`).toBeLessThanOrEqual(ANCHO + 1)
}

test.describe('sin scroll horizontal a 360 px', () => {
  test.use({ viewport: { width: ANCHO, height: 780 } })
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chrome', 'Solo móvil')
    await limpiarAlmacen(page)
  })

  test('pantallas públicas', async ({ page }) => {
    for (const ruta of ['/', '/ingresar', '/trabaja', '/proveedor/entrar', '/equipo/entrar', '/sin-conexion']) {
      await sinScrollHorizontal(page, ruta)
    }
  })

  test('cliente, personal y equipo', async ({ page }) => {
    await crearCliente(page, { nombre: 'Ana Ancho', telefono: '55557360' })
    for (const ruta of [
      '/solicitar',
      '/mi-hogar',
      '/mi-hogar/casas/nueva',
      '/mi-hogar/datos',
      '/mi-hogar/historial',
      '/mi-hogar/avisos',
    ]) {
      await sinScrollHorizontal(page, ruta)
    }

    await cerrarSesion(page)
    await entrarProveedor(page, TELEFONO_ROSA)
    await sinScrollHorizontal(page, '/proveedor')

    await cerrarSesion(page)
    await entrarEquipo(page)
    for (const ruta of [
      '/panel',
      '/panel/resumen',
      '/panel/solicitudes/nueva',
      '/panel/postulaciones',
      '/panel/proveedores',
      '/panel/bitacora',
      '/panel/ayuda',
    ]) {
      await sinScrollHorizontal(page, ruta)
    }
  })
})
