import { test, expect, type Page } from '@playwright/test'
import { cerrarSesion, fijarReloj, limpiarAlmacen, pedirYEscribirCodigo } from './utils'

/*
 * Entrada desde la portada: un selector de rol y dos botones con dos rutas por rol.
 * - Necesito un servicio: Ingresar → /ingresar · Crear cuenta → /crear-cuenta
 * - Quiero dar servicio: Ingresar → /proveedor/entrar · Postularme → /trabaja
 * Cada ruta tiene sus textos fijos: no cambian por lo que se hizo antes ni al volver con Atrás.
 */

/** El enlace a la vista (en escritorio, en la barra de arriba; en móvil, en la de abajo). */
function boton(page: Page, nombre: string) {
  return page.getByRole('link', { name: nombre, exact: true }).first()
}

/** Compara el texto que se ve (no el que está oculto con CSS). */
async function tituloEs(page: Page, texto: string | RegExp) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(texto, { useInnerText: true })
}

/** La portada ya hidrató: React quitó las variantes que se pintan antes de saber el rol. */
async function portadaLista(page: Page) {
  await expect(page.locator('[data-pendiente], [data-solo-rol], [data-solo-acceso]')).toHaveCount(0)
}

test.beforeEach(async ({ page }) => {
  await limpiarAlmacen(page)
})

test('el selector de rol cambia los dos botones y Atrás no cambia los textos', async ({ page }) => {
  await page.goto('/')
  await portadaLista(page)
  await expect(page.getByRole('tab', { name: 'Necesito un servicio' })).toHaveAttribute('aria-selected', 'true')
  await tituloEs(page, 'Tu casa, resuelta.')
  await expect(boton(page, 'Ingresar')).toHaveAttribute('href', '/ingresar')
  await expect(boton(page, 'Crear cuenta')).toHaveAttribute('href', '/crear-cuenta')

  // Cliente → Crear cuenta → Atrás → Ingresar → Atrás: cada ruta con su texto, sin diálogos.
  await boton(page, 'Crear cuenta').click()
  await expect(page).toHaveURL(/\/crear-cuenta$/)
  await tituloEs(page, 'Crea tu cuenta')
  await page.goBack()
  await tituloEs(page, 'Tu casa, resuelta.')
  await boton(page, 'Ingresar').click()
  await expect(page).toHaveURL(/\/ingresar$/)
  await tituloEs(page, 'Entra con tu teléfono')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goBack()
  await page.goForward()
  await tituloEs(page, 'Entra con tu teléfono')
  await page.goBack()

  // Quiero dar servicio: otros dos botones, otras dos rutas.
  await page.getByRole('tab', { name: 'Quiero dar servicio' }).click()
  await expect(page.getByRole('tab', { name: 'Quiero dar servicio' })).toHaveAttribute('aria-selected', 'true')
  await tituloEs(page, 'Tu trabajo, con más servicios.')
  await expect(boton(page, 'Ingresar')).toHaveAttribute('href', '/proveedor/entrar')
  await expect(boton(page, 'Postularme')).toHaveAttribute('href', '/trabaja')
  await expect(page.getByRole('link', { name: 'Crear cuenta' })).toHaveCount(0)

  await boton(page, 'Postularme').click()
  await expect(page).toHaveURL(/\/trabaja$/)
  await page.goBack()
  await tituloEs(page, 'Tu trabajo, con más servicios.')
  await expect(boton(page, 'Postularme')).toBeVisible()

  await boton(page, 'Ingresar').click()
  await expect(page).toHaveURL(/\/proveedor\/entrar$/)
  await tituloEs(page, 'Mis servicios')
  await page.goBack()
  await tituloEs(page, 'Tu trabajo, con más servicios.')

  // Se recuerda en la pestaña: al recargar sigue «Quiero dar servicio».
  await page.reload()
  await tituloEs(page, 'Tu trabajo, con más servicios.')
  await expect(page.getByRole('tab', { name: 'Quiero dar servicio' })).toHaveAttribute('aria-selected', 'true')
})

test('el rol recordado se ve desde el primer cuadro, antes de hidratar', async ({ page }) => {
  await page.goto('/')
  await portadaLista(page)
  await page.getByRole('tab', { name: 'Quiero dar servicio' }).click()
  // Sin el JavaScript de la página (React no hidrata): solo corre el script en línea.
  await page.route(/\/_next\/static\/chunks\/.*\.js/, (r) => r.abort())
  await page.reload()
  await expect(page.locator('[data-solo-rol]').first()).toBeAttached()
  await tituloEs(page, 'Tu trabajo, con más servicios.')
  await expect(page.getByRole('tab', { name: 'Quiero dar servicio' })).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(boton(page, 'Postularme')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Crear cuenta' })).toHaveCount(0)
})

test('salir a la mitad y volver a entrar empieza de cero, con los textos de cada ruta', async ({ page }) => {
  await page.goto('/')
  await portadaLista(page)
  await boton(page, 'Crear cuenta').click()
  await tituloEs(page, 'Crea tu cuenta')
  await page.getByLabel('Teléfono', { exact: true }).filter({ visible: true }).fill('41230021')
  await page.getByRole('button', { name: 'Recibir código' }).click()
  await tituloEs(page, 'Escribe el código')

  await page.getByRole('link', { name: 'Volver al inicio' }).click()
  await tituloEs(page, 'Tu casa, resuelta.')
  await boton(page, 'Ingresar').click()
  await tituloEs(page, 'Entra con tu teléfono')
  await page.getByRole('link', { name: 'Volver al inicio' }).click()
  await boton(page, 'Crear cuenta').click()
  await tituloEs(page, 'Crea tu cuenta')
})

test('el enlace viejo /ingresar?modo=crear lleva a /crear-cuenta y conserva a dónde ibas', async ({ page }) => {
  await page.goto('/ingresar?modo=crear&siguiente=%2Fmi-hogar%2Fdatos')
  await expect(page).toHaveURL(/\/crear-cuenta\?.*siguiente=%2Fmi-hogar%2Fdatos/)
  await tituloEs(page, 'Crea tu cuenta')
})

test('Ingresar sin cuenta ofrece crearla sin otro código; Crear cuenta con cuenta entra a Mi hogar', async ({ page }) => {
  const telefono = '41230031'

  // /ingresar con un número nuevo: primero se verifica el código, luego se dice que no hay cuenta.
  await page.goto('/ingresar')
  await pedirYEscribirCodigo(page, telefono)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await tituloEs(page, 'Aún no tienes cuenta con este número')
  await page.getByRole('button', { name: 'Crear mi cuenta' }).click()
  // Sigue con el mismo permiso de alta: sin pedir otro código.
  await tituloEs(page, '¿Cómo te llamas?')
  await page.getByLabel('Tu nombre').fill('Lucía Cruzada')
  await page.getByRole('button', { name: 'Continuar' }).click()
  // La casa se pide en tres pasos: cómo es, dónde está (con zona cubierta) y cómo se entra.
  await page.getByLabel('Nombre corto').fill('Casa')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Dirección').fill('5ta av 12-34, Zona 10')
  await page.getByLabel('Zona (opcional)').fill('10')
  await page.getByLabel('Referencias').fill('Casa blanca')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await page.waitForURL('**/solicitar**', { timeout: 30_000 })

  // Al entrar, la pantalla de entrada se reemplaza en el historial: Atrás vuelve a la portada.
  await page.goBack()
  await tituloEs(page, 'Tu casa, resuelta.')
  // Con la sesión abierta, la entrada no vuelve al código: dice que ya entraste.
  await page.goto('/ingresar')
  await tituloEs(page, 'Ya entraste con tu cuenta')

  // /crear-cuenta con ese mismo número (ya tiene cuenta): entra y se lo decimos en Mi hogar.
  await cerrarSesion(page)
  // Entre un código y el siguiente hay que esperar 30 segundos: se adelanta el reloj.
  await fijarReloj(page, new Date(Date.now() + 5 * 60_000).toISOString())
  await page.goto('/crear-cuenta')
  await tituloEs(page, 'Crea tu cuenta')
  await pedirYEscribirCodigo(page, telefono)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.waitForURL('**/mi-hogar', { timeout: 30_000 })
  await expect(page.getByRole('status').filter({ hasText: 'Ya tenías cuenta: te llevamos a Mi hogar.' })).toBeVisible()
})
