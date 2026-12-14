import { CLAVE_DATOS_DEMO } from '../src/features/acceso/lib/claves'
import { expect, test, type Page } from '@playwright/test'
import { MockRepository, almacenEnMemoria, crearSemilla } from '@fixer/data'
import type { Accion, Actor, Hogar } from '@fixer/domain'
import { fijarReloj, limpiarAlmacen } from './utils'

/*
 * Autoservicio del cliente: cambiar la fecha, cancelar con y sin cargo, calificar con propina,
 * ver el recibo y los avisos. El estado se arma en Node con el mismo repositorio de prueba y las
 * mismas reglas (el recorrido largo ya se prueba en `cliente-punta-a-punta`), y se carga en el
 * navegador con una sesión de cliente.
 */

// Sábado 28 nov, 10:00 en Guatemala. El servicio es el lunes 30 en la mañana (desde las 8:00).
const SABADO = '2026-11-28T16:00:00.000Z'
// Lunes 16 nov: de ahí al domingo 29 pasan más de 5 días hábiles.
const PEDIDO = '2026-11-16T16:00:00.000Z'
// Domingo 29 nov, 14:00: ya pasó el límite sin cargo (domingo 8:00).
const DOMINGO_TARDE = '2026-11-29T20:00:00.000Z'
const LUNES_NOCHE = '2026-11-30T23:00:00.000Z'

const CLAVE_ESTADO = CLAVE_DATOS_DEMO
const cliente: Actor = { tipo: 'cliente', id: 'c-e2e', nombre: 'Ana López' }
const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
const archivo = { nombre: 'boleta.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 1000 }

const casa: Hogar = {
  id: 'h-e2e',
  clienteId: cliente.id,
  alias: 'Casa',
  tipo: 'casa',
  habitaciones: 2,
  banos: 1,
  niveles: 1,
  mascotas: false,
  ubicacion: { municipioId: 'mixco', zona: 7 },
  privado: {
    direccion: '5a avenida 3-20',
    referencias: 'Portón negro',
    acceso: { tipo: 'directo', instrucciones: '' },
    coordenadas: null,
    personasDeConfianza: [],
  },
  archivada: false,
  creadaEn: SABADO,
  actualizadaEn: SABADO,
}

/** Servicio pedido, cotizado (Q 350), pagado, con casa verificada y asignado a Rosa. */
async function servicioAsignado(opciones: { cerrado?: boolean } = {}) {
  const semilla = crearSemilla()
  semilla.clientes = [{ id: cliente.id, nombre: cliente.nombre, telefono: '55551234', correo: null }]
  semilla.hogares = [casa]
  const almacen = almacenEnMemoria()
  // El servicio se pidió y pagó hace más de 5 días hábiles: ya no corre el retracto y rige el cargo por cancelar tarde.
  const r = new MockRepository({ almacen, semilla: () => semilla, reloj: () => PEDIDO })
  const creada = await r.crearSolicitud(
    {
      idempotencyKey: 'e2e00000-0000-4000-8000-000000000001',
      hogarId: casa.id,
      items: [{ servicioId: 'express', cantidad: 1 }],
      fecha: '2026-11-30',
      turno: 'manana',
      metodoPago: 'tarjeta',
      aceptaPrivacidad: true,
    },
    cliente,
  )
  if (!creada.ok) throw new Error(creada.error.mensaje)
  const id = creada.valor.id
  const pasos: [Accion, Actor][] = [
    [{ tipo: 'cotizar', montoCentavos: 35_000, detalle: 'Express' }, agente],
    [{ tipo: 'aceptar_cotizacion', version: 1 }, cliente],
    [{ tipo: 'subir_comprobante', archivo }, cliente],
    [{ tipo: 'verificar_comprobante' }, agente],
  ]
  for (const [accion, actor] of pasos) {
    const p = await r.ejecutar(id, accion, actor)
    if (!p.ok) throw new Error(`${accion.tipo}: ${p.error.mensaje}`)
  }
  await r.verificarHogar(casa.id, { metodo: 'llamada', nota: 'Confirmó' }, agente)
  const asignada = await r.ejecutar(id, { tipo: 'asignar', proveedorId: 'p-rosa' }, agente)
  if (!asignada.ok) throw new Error(asignada.error.mensaje)

  const estado = JSON.parse(almacen.leer()!) as {
    solicitudes: Array<{ id: string; estado: string; historial: unknown[] }>
  }
  if (opciones.cerrado) {
    // El servicio terminado y confirmado (el recorrido completo se prueba aparte).
    const s = estado.solicitudes.find((x) => x.id === id)!
    s.estado = 'cerrada'
    s.historial.push({ estado: 'cerrada', en: '2026-11-30T20:00:00.000Z', por: cliente })
  }
  return { id, estado: JSON.stringify(estado) }
}

/** Carga el estado y la sesión del cliente, con la hora fija. */
async function abrirComoCliente(page: Page, estado: string, reloj: string, ruta: string) {
  await limpiarAlmacen(page)
  await fijarReloj(page, reloj)
  await page.evaluate(
    ([clave, valor, sesion]) => {
      localStorage.setItem(clave, valor)
      localStorage.setItem('fixer-sesion', sesion)
    },
    [
      CLAVE_ESTADO,
      estado,
      JSON.stringify({ tipo: 'cliente', id: cliente.id, expiraEn: '2027-06-01T00:00:00.000Z' }),
    ] as const,
  )
  await page.goto(ruta)
}

test('cambia la fecha antes del límite y Rosa sigue asignada', async ({ page }) => {
  const { id, estado } = await servicioAsignado()
  await abrirComoCliente(page, estado, SABADO, `/mi-hogar/servicios/${id}`)

  await expect(page.getByText(/Rosa llega el lunes 30/)).toBeVisible()
  await page.getByRole('button', { name: 'Cambiar fecha' }).click()
  const dialogo = page.getByRole('dialog', { name: 'Cambiar la fecha' })
  await expect(dialogo.getByText('Te quedan 2 cambios.', { exact: false })).toBeVisible()
  await dialogo.getByLabel('Nuevo día').fill('2026-12-02')
  await dialogo.getByRole('radio', { name: /Tarde/ }).check({ force: true })
  await dialogo.getByLabel(/Motivo/).fill('Cita médica')
  await dialogo.getByRole('button', { name: 'Cambiar fecha' }).click()

  await expect(dialogo).toBeHidden()
  await expect(page.getByText(/Rosa llega el miércoles 2/)).toBeVisible()
  await page.getByRole('button', { name: 'Cambiar fecha' }).click()
  await expect(dialogo.getByText('Te queda 1 cambio.', { exact: false })).toBeVisible()
})

test('cancela sin cargo antes del límite', async ({ page }) => {
  const { id, estado } = await servicioAsignado()
  await abrirComoCliente(page, estado, SABADO, `/mi-hogar/servicios/${id}`)

  await page.getByRole('button', { name: 'Cancelar solicitud' }).click()
  const dialogo = page.getByRole('dialog', { name: '¿Cancelar tu solicitud?' })
  await expect(dialogo.getByText('Sin cargo hasta mañana 8:00 a. m.')).toBeVisible()
  await dialogo.getByLabel(/Motivo/).fill('Ya no lo necesito')
  await dialogo.getByRole('button', { name: 'Sí, cancelar' }).click()

  await expect(dialogo).toBeHidden()
  await expect(page.getByText(/No tuvo cargo/).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cambiar fecha' })).toHaveCount(0)
})

test('cancela tarde: antes de confirmar ve el cargo y después el recibo del cargo', async ({ page }) => {
  const { id, estado } = await servicioAsignado()
  await abrirComoCliente(page, estado, DOMINGO_TARDE, `/mi-hogar/servicios/${id}`)

  await page.getByRole('button', { name: 'Cancelar solicitud' }).click()
  const dialogo = page.getByRole('dialog', { name: '¿Cancelar tu solicitud?' })
  await expect(dialogo.getByText('Cancelar ahora tiene un cargo de Q 87.50.')).toBeVisible()
  await dialogo.getByLabel(/Motivo/).fill('Me surgió un viaje')
  await dialogo.getByRole('button', { name: 'Cancelar con cargo' }).click()

  await expect(dialogo).toBeHidden()
  await expect(page.getByText(/cargo de Q 87\.50/i).first()).toBeVisible()
  await page.getByRole('link', { name: 'Ver recibo' }).click()
  await expect(page.getByRole('heading', { name: 'Recibo del cargo por cancelación' })).toBeVisible()
  await expect(page.getByText('Este recibo no es una factura.', { exact: false })).toBeVisible()
})

test('califica con etiquetas y propina, y ve el recibo con la propina', async ({ page }) => {
  const { id, estado } = await servicioAsignado({ cerrado: true })
  await abrirComoCliente(page, estado, LUNES_NOCHE, `/mi-hogar/servicios/${id}`)

  await page.getByRole('radio', { name: /5 estrellas/i }).check({ force: true })
  await page.getByRole('checkbox', { name: 'Puntual' }).check({ force: true })
  await page.getByRole('radio', { name: 'Q 30' }).check({ force: true })
  // La propina se paga con tarjeta (ya viene marcada).
  await page.getByRole('radio', { name: /^Tarjeta/ }).check({ force: true })
  await page.getByRole('button', { name: 'Enviar evaluación' }).click()

  await expect(page.getByText('¡Gracias por tu evaluación!')).toBeVisible()
  await expect(page.getByText('Propina de Q 30.00 para Rosa. ¡Gracias!')).toBeVisible()

  await page.getByRole('link', { name: 'Ver recibo' }).click()
  await expect(page).toHaveURL(new RegExp(`/mi-hogar/servicios/${id}/recibo$`))
  await expect(page.getByRole('heading', { name: 'Recibo' })).toBeVisible()
  await expect(page.getByText('Express').first()).toBeVisible()
  await expect(page.getByText(/Propina/).first()).toBeVisible()
  await expect(page.getByText('Q 380.00').first()).toBeVisible()
  await expect(page.getByText('Este recibo no es una factura.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Imprimir o guardar PDF' })).toBeVisible()
})

test('avisos: la campana cuenta los no leídos y se marcan como leídos', async ({ page }) => {
  const { estado } = await servicioAsignado()
  await abrirComoCliente(page, estado, SABADO, '/mi-hogar')

  const campana = page.getByRole('link', { name: 'Avisos, 3 sin leer' })
  await expect(campana).toBeVisible()
  await campana.click()
  await expect(page.getByRole('heading', { name: 'Avisos' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Nuevo: Rosa te atenderá/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Nuevo: Tu precio está listo/ })).toBeVisible()

  await page.getByRole('button', { name: 'Marcar todo como leído' }).click()
  await expect(page.getByRole('link', { name: 'Avisos', exact: true })).toBeVisible()
  await expect(page.getByText('Nuevo:')).toHaveCount(0)
})
