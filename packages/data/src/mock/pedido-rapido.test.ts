import { entradaParaRepetir, ultimaParaRepetir, type Actor, type Hogar } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

const AHORA = '2026-11-28T16:00:00.000Z'
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const otro: Actor = { tipo: 'cliente', id: 'c2', nombre: 'Beto' }
const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía' }

const casa: Hogar = {
  id: 'h1',
  clienteId: 'c1',
  alias: 'Casa',
  tipo: 'casa',
  habitaciones: 2,
  banos: 1,
  niveles: 1,
  mascotas: false,
  ubicacion: { municipioId: 'guatemala', zona: 10 },
  privado: {
    direccion: '5a avenida 3-20',
    referencias: '',
    acceso: { tipo: 'directo', instrucciones: '' },
    coordenadas: null,
    personasDeConfianza: [],
  },
  archivada: false,
  creadaEn: AHORA,
  actualizadaEn: AHORA,
}

function mundo() {
  let ahora = AHORA
  const semilla = crearSemilla()
  semilla.clientes = [
    { id: 'c1', nombre: 'Ana', telefono: '55551234', correo: null },
    { id: 'c2', nombre: 'Beto', telefono: '55551235', correo: null },
  ]
  semilla.hogares = [casa]
  const almacen = almacenEnMemoria()
  const r = new MockRepository({ almacen, semilla: () => semilla, reloj: () => ahora })
  return { r, almacen, mover: (iso: string) => (ahora = iso) }
}

const ITEMS = [
  { servicioId: 'limpieza-profunda', cantidad: 1 },
  { servicioId: 'extra-horno', cantidad: 1 },
]

describe('limpieza de siempre', () => {
  it('el dueño la guarda por casa; nadie más', async () => {
    const { r } = mundo()
    const p = await r.guardarPreferenciaHogar('h1', { items: ITEMS, turno: 'tarde', metodoPago: 'efectivo', notas: 'Perro' }, cliente)
    expect(p.ok && p.valor).toMatchObject({ hogarId: 'h1', turno: 'tarde', notas: 'Perro' })
    expect((await r.guardarPreferenciaHogar('h1', { items: ITEMS, turno: 'tarde', metodoPago: 'efectivo' }, otro)).ok).toBe(false)
    expect((await r.guardarPreferenciaHogar('h1', { items: ITEMS, turno: 'tarde', metodoPago: 'efectivo' }, agente)).ok).toBe(false)
    const mal = await r.guardarPreferenciaHogar('h1', { items: [{ servicioId: 'extra-horno', cantidad: 1 }], turno: 'tarde', metodoPago: 'efectivo' }, cliente)
    expect(!mal.ok && mal.error.codigo).toBe('DATOS_INVALIDOS')
    // Se reemplaza, no se duplica.
    await r.guardarPreferenciaHogar('h1', { items: ITEMS, turno: 'manana', metodoPago: 'efectivo' }, cliente)
    expect((await r.listarPreferenciasHogar('c1')).map((x) => x.turno)).toEqual(['manana'])
    expect(await r.listarPreferenciasHogar('c2')).toEqual([])
  })
})

describe('favoritas y repetir la última', () => {
  async function servicioCerradoConRosa(r: MockRepository) {
    const c = await r.crearSolicitud(
      {
        idempotencyKey: crypto.randomUUID(),
        hogarId: 'h1',
        items: ITEMS,
        fecha: '2026-11-30',
        turno: 'manana',
        metodoPago: 'transferencia',
        aceptaPrivacidad: true,
        notas: 'Llaves con el guardia',
      },
      cliente,
    )
    if (!c.ok) throw new Error(c.error.mensaje)
    return c.valor.id
  }

  it('solo se marca después de un servicio con esa persona', async () => {
    const { r, almacen } = mundo()
    const id = await servicioCerradoConRosa(r)
    const antes = await r.marcarFavorita('p-rosa', cliente)
    expect(!antes.ok && antes.error.codigo).toBe('ESTADO_INVALIDO')
    // El servicio terminó con Rosa (lo armamos directo en el estado: aquí no se prueba el flujo).
    const e = JSON.parse(almacen.leer() ?? '{}')
    e.solicitudes = e.solicitudes.map((s: { id: string }) =>
      s.id === id ? { ...s, estado: 'cerrada', proveedorId: 'p-rosa' } : s,
    )
    almacen.escribir(JSON.stringify(e))

    const r1 = await r.marcarFavorita('p-rosa', cliente)
    expect(r1.ok && r1.valor.map((f) => f.proveedorId)).toEqual(['p-rosa'])
    expect(await r.listarFavoritas('c1')).toHaveLength(1)
    expect((await r.marcarFavorita('p-rosa', agente)).ok).toBe(false)
    const r2 = await r.quitarFavorita('p-rosa', cliente)
    expect(r2.ok && r2.valor).toEqual([])

    // «Repetir la última» pide a Rosa otra vez, con las mismas notas.
    const ultima = ultimaParaRepetir(await r.listarSolicitudesDeCliente('c1'))!
    const repetida = await r.crearSolicitud(
      entradaParaRepetir(ultima, { fecha: '2026-12-07', turno: 'tarde', idempotencyKey: crypto.randomUUID() }),
      cliente,
    )
    expect(repetida.ok && repetida.valor).toMatchObject({
      fecha: '2026-12-07',
      turno: 'tarde',
      personaPreferidaId: 'p-rosa',
      notas: 'Llaves con el guardia',
    })
  })
})

describe('limpiezas fijas', () => {
  it('cada visita se crea al leer, unos días antes; pausar y cancelar la detienen', async () => {
    const { r, mover } = mundo()
    const primera = await r.crearSolicitud(
      {
        idempotencyKey: crypto.randomUUID(),
        hogarId: 'h1',
        items: ITEMS,
        fecha: '2026-11-30',
        turno: 'manana',
        metodoPago: 'transferencia',
        aceptaPrivacidad: true,
      },
      cliente,
    )
    if (!primera.ok) throw new Error(primera.error.mensaje)
    const rec = await r.crearRecurrencia(
      {
        hogarId: 'h1',
        items: ITEMS,
        turno: 'manana',
        metodoPago: 'transferencia',
        frecuencia: 'semanal',
        primeraFecha: '2026-11-30',
        primeraSolicitudId: primera.valor.id,
      },
      cliente,
    )
    if (!rec.ok) throw new Error(rec.error.mensaje)
    expect(rec.valor.proximaFecha).toBe('2026-12-07')
    expect((await r.obtenerSolicitud(primera.valor.id))?.recurrenciaId).toBe(rec.valor.id)
    expect((await r.crearRecurrencia({ ...rec.valor, primeraFecha: '2026-11-30' }, otro)).ok).toBe(false)

    // El 1 de diciembre (6 días antes del 7) aparece la siguiente visita.
    mover('2026-12-01T16:00:00.000Z')
    const suyas = await r.listarSolicitudesDeCliente('c1')
    expect(suyas.map((s) => s.fecha).sort()).toEqual(['2026-11-30', '2026-12-07'])
    const visita = suyas.find((s) => s.fecha === '2026-12-07')!
    expect(visita).toMatchObject({ estado: 'solicitada', recurrenciaId: rec.valor.id, turno: 'manana' })
    // Leer otra vez no la duplica.
    expect(await r.listarSolicitudesDeCliente('c1')).toHaveLength(2)
    const [serie] = await r.listarRecurrencias('c1')
    expect(serie).toMatchObject({ proximaFecha: '2026-12-14', estado: 'activa' })

    const pausa = await r.cambiarRecurrencia(rec.valor.id, 'pausar', cliente)
    expect(pausa.ok && pausa.valor.estado).toBe('pausada')
    expect((await r.cambiarRecurrencia(rec.valor.id, 'cancelar', otro)).ok).toBe(false)
    mover('2026-12-09T16:00:00.000Z')
    expect(await r.listarSolicitudesDeCliente('c1')).toHaveLength(2)
    const cancelada = await r.cambiarRecurrencia(rec.valor.id, 'cancelar', cliente)
    expect(cancelada.ok && cancelada.valor.estado).toBe('cancelada')
  })

  it('no abre otra serie sobre la misma visita', async () => {
    const { r } = mundo()
    const primera = await r.crearSolicitud(
      {
        idempotencyKey: crypto.randomUUID(),
        hogarId: 'h1',
        items: ITEMS,
        fecha: '2026-11-30',
        turno: 'manana',
        metodoPago: 'transferencia',
        aceptaPrivacidad: true,
      },
      cliente,
    )
    if (!primera.ok) throw new Error(primera.error.mensaje)
    const entrada = {
      hogarId: 'h1',
      items: ITEMS,
      turno: 'manana' as const,
      metodoPago: 'transferencia' as const,
      frecuencia: 'semanal' as const,
      primeraFecha: '2026-11-30',
      primeraSolicitudId: primera.valor.id,
    }
    const fechaMala = await r.crearRecurrencia({ ...entrada, primeraFecha: '2026-12-07' }, cliente)
    expect(!fechaMala.ok && fechaMala.error.mensaje).toBe('La fecha tiene que ser la de esa visita.')
    expect(await r.listarRecurrencias('c1')).toHaveLength(0)
    const rec = await r.crearRecurrencia(entrada, cliente)
    if (!rec.ok) throw new Error(rec.error.mensaje)
    const otra = await r.crearRecurrencia(entrada, cliente)
    expect(!otra.ok && otra.error.mensaje).toBe('Esta visita ya es parte de una limpieza fija.')
    expect(await r.listarRecurrencias('c1')).toHaveLength(1)
    expect((await r.obtenerSolicitud(primera.valor.id))?.recurrenciaId).toBe(rec.valor.id)
  })

  it('pausa la serie si la casa se archiva, y no la deja pendiente en cada lectura', async () => {
    const { r, mover } = mundo()
    const primera = await r.crearSolicitud(
      {
        idempotencyKey: crypto.randomUUID(),
        hogarId: 'h1',
        items: ITEMS,
        fecha: '2026-11-30',
        turno: 'manana',
        metodoPago: 'transferencia',
        aceptaPrivacidad: true,
      },
      cliente,
    )
    if (!primera.ok) throw new Error(primera.error.mensaje)
    const rec = await r.crearRecurrencia(
      {
        hogarId: 'h1',
        items: ITEMS,
        turno: 'manana',
        metodoPago: 'transferencia',
        frecuencia: 'semanal',
        primeraFecha: '2026-11-30',
        primeraSolicitudId: primera.valor.id,
      },
      cliente,
    )
    expect(rec.ok).toBe(true)
    expect((await r.archivarHogar('h1', cliente)).ok).toBe(true)
    mover('2026-12-01T16:00:00.000Z')
    expect(await r.listarSolicitudesDeCliente('c1')).toHaveLength(1)
    expect((await r.listarRecurrencias('c1'))[0]?.estado).toBe('pausada')
    mover('2026-12-20T16:00:00.000Z')
    expect(await r.listarSolicitudesDeCliente('c1')).toHaveLength(1)
    expect((await r.listarRecurrencias('c1'))[0]?.estado).toBe('pausada')
  })
})
