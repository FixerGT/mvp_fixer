import { expect, test } from '@playwright/test'
import {
  CASA,
  FECHA_SERVICIO,
  RELOJ_DIA_SERVICIO,
  RELOJ_SOLICITUD,
  clienteAceptaYPaga,
  completarSolicitud,
  equipoCotiza,
  equipoVerificaYAsignaRosa,
} from './flujo-helpers'
import {
  TELEFONO_ROSA,
  cerrarSesion,
  crearCliente,
  entrarCliente,
  entrarProveedor,
  fijarReloj,
  limpiarAlmacen,
  subirFotosDelMomento,
} from './utils'

test.describe.configure({ mode: 'serial' })

/** ~3 km al norte de la casa: de donde sale Rosa. */
const SALIDA = { latitude: CASA.lat + 0.027, longitude: CASA.lng }

test('el cliente fija su casa con un pin; Rosa va en camino, el cliente ve en cuánto llega y luego llega', async ({
  page,
  context,
}, testInfo) => {
  const cliente = {
    nombre: 'Cliente Mapa E2E',
    telefono: testInfo.project.name === 'mobile-chrome' ? '58444446' : '58444445',
  }
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: CASA.lat, longitude: CASA.lng })

  // 1. Alta con el pin de la casa (sin depender de que el mapa dibuje: "Usar mi ubicación").
  await limpiarAlmacen(page)
  await fijarReloj(page, RELOJ_SOLICITUD)
  await crearCliente(page, cliente, async (p) => {
    await expect(p.getByRole('group', { name: /Tu casa en el mapa/i })).toBeVisible()
    await p.getByRole('button', { name: 'Usar mi ubicación' }).click()
    await expect(p.getByText('Pin fijado.')).toBeVisible()
  })
  await completarSolicitud(page, { fecha: FECHA_SERVICIO })
  const id = page.url().split('/').pop() ?? ''
  expect(id.length).toBeGreaterThan(0)
  await equipoCotiza(page, id)
  await clienteAceptaYPaga(page, cliente.telefono)
  await equipoVerificaYAsignaRosa(page, id)

  // 2. Día del servicio: Rosa ve cómo llegar y avisa que va en camino.
  await fijarReloj(page, RELOJ_DIA_SERVICIO)
  await context.setGeolocation(SALIDA)
  await cerrarSesion(page)
  await entrarProveedor(page, TELEFONO_ROSA)
  await page.goto(`/proveedor/servicio/${id}`)
  await expect(page.getByRole('link', { name: 'Abrir en Google Maps' })).toHaveAttribute(
    'href',
    /destination=14\.630000,-90\.510000/,
  )
  await expect(page.getByRole('link', { name: 'Abrir en Waze' })).toHaveAttribute('href', /ll=14\.630000,-90\.510000/)
  await page.getByRole('button', { name: 'Voy en camino' }).click()
  await expect(page.getByRole('heading', { name: 'Vas en camino' })).toBeVisible()
  await expect(page.getByText(/Compartimos tu ubicación con el cliente/)).toBeVisible({ timeout: 20_000 })

  // 3. El cliente ve "Rosa va en camino · llega en ~N min" y su código de llegada.
  await cerrarSesion(page)
  await entrarCliente(page, cliente.telefono)
  await page.goto(`/mi-hogar/servicios/${id}`)
  await expect(page.getByRole('heading', { name: /Rosa va en camino · llega en ~\d+ min/ })).toBeVisible({
    timeout: 20_000,
  })
  const codigo = (await page.getByTestId('codigo-llegada').first().textContent())?.trim() ?? ''
  expect(codigo).toMatch(/^\d{4}$/)

  // 4. Rosa llega a la casa y marca "Llegué" con el código.
  await context.setGeolocation({ latitude: CASA.lat, longitude: CASA.lng })
  await cerrarSesion(page)
  await entrarProveedor(page, TELEFONO_ROSA)
  await page.goto(`/proveedor/servicio/${id}`)
  await subirFotosDelMomento(page.locator('#foto-fachada'))
  await page.getByRole('radio', { name: /Escribir el código/i }).check({ force: true })
  await page.getByLabel('Código de 4 números', { exact: true }).fill(codigo)
  await page.getByRole('button', { name: 'Confirmar llegada' }).click()
  await expect(page.getByText(/Mínimo 3/i)).toBeVisible({ timeout: 20_000 })

  // Sin historial: la última ubicación se borró al llegar y la bitácora no tiene coordenadas.
  const guardado = await page.evaluate((solicitudId) => {
    const e = JSON.parse(localStorage.getItem('fixer-demo-v3') ?? '{}') as {
      posicionesEnCamino?: Record<string, unknown>
      bitacora?: Array<{ accion: string; entidadId: string; despues: unknown }>
      solicitudes?: Array<{ id: string; verificacion: { llegada?: { ubicacion?: { distanciaM: number | null } } } }>
    }
    return {
      posiciones: Object.keys(e.posicionesEnCamino ?? {}),
      salio: (e.bitacora ?? []).filter((b) => b.entidadId === solicitudId && b.accion === 'salio_hacia_casa'),
      distancia: e.solicitudes?.find((s) => s.id === solicitudId)?.verificacion.llegada?.ubicacion?.distanciaM,
    }
  }, id)
  expect(guardado.posiciones).toEqual([])
  expect(guardado.salio).toHaveLength(1)
  expect(JSON.stringify(guardado.salio)).not.toMatch(/lat|lng/)
  // La distancia de llegada se midió contra el pin de la casa.
  expect(guardado.distancia).toBeLessThan(5)

  // 5. El cliente ya no ve "en camino".
  await cerrarSesion(page)
  await entrarCliente(page, cliente.telefono)
  await page.goto(`/mi-hogar/servicios/${id}`)
  await expect(page.getByText(/Rosa|Identidad verificada/i).first()).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('heading', { name: /va en camino/ })).toHaveCount(0)
})
