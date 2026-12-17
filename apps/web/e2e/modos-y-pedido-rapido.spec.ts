import { CLAVE_DATOS_DEMO } from '../src/features/acceso/lib/claves'
import { expect, test, type Page } from '@playwright/test'
import { FECHA_SERVICIO, RELOJ_SOLICITUD } from './flujo-helpers'
import {
  TELEFONO_ROSA,
  cerrarSesion,
  crearCliente,
  entrarCliente,
  entrarEquipo,
  entrarProveedor,
  fijarReloj,
  fotoFalsa,
  limpiarAlmacen,
} from './utils'

/*
 * «Fixer elige» (favorita, aceptar y rechazar), «Con ofertas» (publicar, dos ofertas, elegir,
 * asignar) y pedir en 1 toque (repetir la última, limpieza fija). Flujos largos: solo en
 * escritorio, como las demás pruebas de punta a punta.
 */
test.describe.configure({ mode: 'default' })
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile-chrome', 'Flujos largos: corren en escritorio')
})

const TELEFONO_CARMEN = '55550103'

interface Opciones {
  fecha?: string
  modo?: 'Fixer elige' | 'Con ofertas'
  favorita?: string
  precio?: string
  frecuencia?: 'Cada semana' | 'Cada 15 días'
}

/** Asistente con sesión de cliente: casa, limpieza básica, fecha y turno, y las opciones nuevas. */
async function pedir(page: Page, o: Opciones = {}) {
  await page.goto('/solicitar')
  const casa = page.getByRole('radio', { name: /Casa de 1 nivel/i })
  await expect(casa).toBeVisible({ timeout: 30_000 })
  await casa.click({ force: true })
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('radio', { name: /Express/i }).click({ force: true })
  await page.getByRole('button', { name: 'Continuar' }).click()

  await page.getByLabel('Fecha preferida').fill(o.fecha ?? FECHA_SERVICIO)
  await page.locator('label').filter({ has: page.getByRole('radio', { name: /Mañana/i }) }).click()
  if (o.frecuencia) await page.locator('label').filter({ hasText: o.frecuencia }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()

  // «Fixer elige» es el único modo mientras «Con ofertas» está apagado: no hay selector.
  if (o.modo && o.modo !== 'Fixer elige') await page.locator('label').filter({ has: page.getByRole('radio', { name: new RegExp(o.modo) }) }).click()
  if (o.favorita) {
    await page.locator('label').filter({ has: page.getByRole('radio', { name: new RegExp(o.favorita) }) }).click()
  }
  if (o.precio) await page.getByLabel(/Precio que sugieres/).fill(o.precio)
  await page.getByRole('checkbox', { name: /Acepto el aviso de privacidad/i }).check()
  await page.getByRole('button', { name: 'Enviar solicitud' }).click()
  await page.waitForURL('**/mi-hogar/servicios/**', { timeout: 60_000 })
  return page.url().split('/').pop() ?? ''
}

/** Deja un servicio como terminado con Rosa, sin recorrer todo el flujo (eso ya se prueba aparte). */
async function servicioTerminadoConRosa(page: Page, id: string) {
  await page.evaluate(([sid, clave]) => {
    const e = JSON.parse(localStorage.getItem(clave) ?? '{}') as {
      solicitudes: Array<{ id: string; estado: string; proveedorId: string | null; fecha: string }>
    }
    for (const s of e.solicitudes) {
      if (s.id !== sid) continue
      s.estado = 'cerrada'
      s.proveedorId = 'p-rosa'
      s.fecha = '2026-11-20'
    }
    localStorage.setItem(clave, JSON.stringify(e))
  }, [id, CLAVE_DATOS_DEMO] as const)
}

async function verificarPagoYCasa(page: Page, id: string) {
  await cerrarSesion(page)
  await entrarEquipo(page)
  await page.goto(`/panel/solicitud/${id}`)
  // El precio sale solo del tarifario: el equipo pega el enlace de pago y marca el pago.
  await page.getByLabel(/Pegar el enlace de pago/i).fill('https://pagos.ejemplo.gt/e2e')
  await page.getByLabel('Referencia del enlace').fill('ENL-E2E')
  await page.getByRole('button', { name: 'Guardar enlace' }).click()
  await expect(page.getByText('Enlace de pago guardado.')).toBeVisible({ timeout: 20_000 })
  await page.getByLabel('Referencia del pago recibido').fill('PAGO-E2E')
  await page.getByRole('button', { name: 'Marcar como pagado' }).click()
  await expect(page.getByText('Pago registrado.')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('radio', { name: /Por llamada/i }).check({ force: true })
  await page.getByRole('button', { name: 'Verificar casa' }).click()
  await expect(page.getByText('Verificada', { exact: true })).toBeVisible({ timeout: 20_000 })
}

async function pagar(page: Page) {
  await page.locator('#archivo-comprobante').setInputFiles(fotoFalsa())
  await page.getByRole('button', { name: 'Enviar comprobante' }).click()
  await expect(page.getByText('Recibimos tu comprobante', { exact: false }).first()).toBeVisible({ timeout: 20_000 })
}

test('«Fixer elige»: favorita primero; si no puede, pasa a la siguiente y acepta', async ({ page }) => {
  const cliente = { nombre: 'Cliente Favorita', telefono: '58444401' }
  await limpiarAlmacen(page)
  await fijarReloj(page, RELOJ_SOLICITUD)
  await crearCliente(page, cliente)
  const anterior = await pedir(page)
  await servicioTerminadoConRosa(page, anterior)

  // Después del servicio, Rosa queda como favorita.
  await page.goto(`/mi-hogar/servicios/${anterior}`)
  await page.getByRole('button', { name: 'Guardar como favorita' }).click()
  await expect(page.getByText('Tu favorita', { exact: true })).toBeVisible()

  // La nueva limpieza pide a Rosa primero.
  const id = await pedir(page, { modo: 'Fixer elige', favorita: 'Rosa' })
  await cerrarSesion(page)
  await entrarEquipo(page)
  await page.goto(`/panel/solicitud/${id}`)
  await verificarPagoYCasa(page, id)
  await expect(page.getByRole('list', { name: 'Candidatas en orden' }).getByText('Favorita del cliente')).toBeVisible()
  await page.getByRole('button', { name: 'Ofrecer a Rosa' }).click()
  await expect(page.getByText(/Ofrecido a/)).toBeVisible({ timeout: 20_000 })

  // Rosa no puede: se le ofrece a la siguiente.
  await cerrarSesion(page)
  await entrarProveedor(page, TELEFONO_ROSA)
  await page.goto('/proveedor')
  await expect(page.getByRole('heading', { name: 'Te ofrecemos' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('region', { name: 'Te ofrecemos' }).getByText(/5ta av/)).toHaveCount(0)
  await page.getByRole('button', { name: 'No puedo' }).click()
  await page.getByRole('dialog').getByRole('textbox').fill('Tengo otro compromiso')
  await page.getByRole('button', { name: 'Rechazar' }).click()
  await expect(page.getByText(/Se lo ofrecemos a otra persona/)).toBeVisible({ timeout: 20_000 })

  // Carmen acepta y queda asignada.
  await cerrarSesion(page)
  await entrarProveedor(page, TELEFONO_CARMEN)
  await page.goto('/proveedor')
  await page.getByRole('button', { name: 'Aceptar', exact: true }).click()
  await expect(page.getByText('Listo, el servicio es tuyo.')).toBeVisible({ timeout: 20_000 })

  await cerrarSesion(page)
  await entrarEquipo(page)
  await page.goto(`/panel/solicitud/${id}`)
  await expect(page.getByText(/Asignada a/).first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/Carmen/).first()).toBeVisible()
})

// El modo «Con ofertas» negocia el precio, y la base de conocimiento fija el precio: queda apagado junto con el modo.
test.fixme('«Con ofertas»: publica, dos personas ofertan, el cliente elige y queda asignada', async ({ page }) => {
  const cliente = { nombre: 'Cliente Ofertas', telefono: '58444402' }
  await limpiarAlmacen(page)
  await fijarReloj(page, RELOJ_SOLICITUD)
  await crearCliente(page, cliente)
  const id = await pedir(page, { modo: 'Con ofertas', precio: '300' })
  await expect(page.getByRole('heading', { name: 'Ofertas para tu limpieza' })).toBeVisible()

  for (const [telefono, monto] of [
    [TELEFONO_ROSA, '340'],
    [TELEFONO_CARMEN, '320'],
  ] as const) {
    await cerrarSesion(page)
    await entrarProveedor(page, telefono)
    await page.goto('/proveedor/trabajos')
    await expect(page.getByText(/El cliente sugiere/)).toBeVisible({ timeout: 20_000 })
    // Sin dirección ni datos del cliente antes de la asignación.
    await expect(page.getByText(/5ta av|Cliente Ofertas/)).toHaveCount(0)
    await page.getByRole('button', { name: 'Mandar oferta' }).click()
    await page.getByLabel('Tu precio').fill(monto)
    await expect(page.getByText(/Recibes Q/)).toBeVisible()
    await page.getByRole('button', { name: 'Enviar oferta' }).click()
    await expect(page.getByText('Oferta enviada.')).toBeVisible({ timeout: 20_000 })
  }

  await cerrarSesion(page)
  await entrarCliente(page, cliente.telefono)
  await page.goto(`/mi-hogar/servicios/${id}`)
  await page.locator('label').filter({ has: page.getByRole('radio', { name: /Carmen/ }) }).click()
  await page.getByRole('button', { name: /Elegir a Carmen/ }).click()
  await expect(page.getByText(/Aceptada el|Precio acordado/).first()).toBeVisible({ timeout: 20_000 })
  await pagar(page)

  await verificarPagoYCasa(page, id)
  await page.reload()
  await expect(page.getByText(/Asignada a/).first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/Carmen/).first()).toBeVisible()
})

test('«Repetir la última» pide la misma limpieza con un toque', async ({ page }) => {
  const cliente = { nombre: 'Cliente Repite', telefono: '58444403' }
  await limpiarAlmacen(page)
  await fijarReloj(page, RELOJ_SOLICITUD)
  await crearCliente(page, cliente)
  const primera = await pedir(page)
  await page.goto('/mi-hogar')
  await page.getByRole('button', { name: 'Repetir la última' }).click()
  const dialogo = page.getByRole('dialog')
  await expect(dialogo.getByLabel('Fecha')).toHaveValue('2026-11-30')
  await dialogo.getByLabel('Fecha').fill('2026-12-07')
  await dialogo.getByRole('button', { name: 'Pedir otra vez' }).click()
  await page.waitForURL((u) => /\/mi-hogar\/servicios\//.test(u.pathname) && !u.pathname.endsWith(primera))
  await page.goto('/mi-hogar')
  await expect(page.getByText(/7 de diciembre/).first()).toBeVisible({ timeout: 20_000 })
})

test('la limpieza de siempre llena el pedido y salta directo a la fecha', async ({ page }) => {
  const cliente = { nombre: 'Cliente Siempre', telefono: '58444405' }
  await limpiarAlmacen(page)
  await fijarReloj(page, RELOJ_SOLICITUD)
  await crearCliente(page, cliente)
  await page.goto('/solicitar')
  await page.getByRole('radio', { name: /Casa de 1 nivel/i }).click({ force: true })
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('radio', { name: /Express/i }).click({ force: true })
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Fecha preferida').fill(FECHA_SERVICIO)
  await page.locator('label').filter({ has: page.getByRole('radio', { name: /Tarde/i }) }).click()
  await page.getByLabel(/Notas para quien llega/).fill('El perro es tranquilo')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('checkbox', { name: /limpieza de siempre/ }).check()
  await page.getByRole('checkbox', { name: /Acepto el aviso de privacidad/i }).check()
  await page.getByRole('button', { name: 'Enviar solicitud' }).click()
  await page.waitForURL('**/mi-hogar/servicios/**', { timeout: 60_000 })

  await page.goto('/solicitar')
  await page.getByRole('radio', { name: /Casa de 1 nivel/i }).click({ force: true })
  await expect(page.getByText('Usamos tu limpieza de siempre. Solo elige la fecha.')).toBeVisible()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByLabel('Fecha preferida')).toBeVisible()
  await expect(page.getByRole('radio', { name: /Tarde/i })).toBeChecked()
  await expect(page.getByLabel(/Notas para quien llega/)).toHaveValue('El perro es tranquilo')
})

test('una limpieza fija crea la siguiente visita sola, unos días antes', async ({ page }) => {
  const cliente = { nombre: 'Cliente Fija', telefono: '58444404' }
  await limpiarAlmacen(page)
  await fijarReloj(page, RELOJ_SOLICITUD)
  await crearCliente(page, cliente)
  await pedir(page, { frecuencia: 'Cada semana' })
  await page.goto('/mi-hogar')
  await expect(page.getByRole('heading', { name: 'Limpiezas fijas' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/Próxima: .*7 de diciembre/)).toBeVisible()

  // El 1 de diciembre ya aparece la visita del 7 y la serie apunta a la del 14.
  await fijarReloj(page, '2026-12-01T16:00:00.000Z')
  await page.reload()
  await expect(page.getByText(/Próxima: .*14 de diciembre/)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/7 de diciembre/).first()).toBeVisible()

  await page.getByRole('button', { name: 'Pausar' }).click()
  await expect(page.getByText('En pausa')).toBeVisible()
})
