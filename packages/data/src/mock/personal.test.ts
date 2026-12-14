import {
  FIXO_CONFIG,
  crearSolicitud,
  type Actor,
  type DisponibilidadInput,
  type Estado,
  type Hogar,
  type Solicitud,
} from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import type { EstadoDemo } from './mock-repository'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

// Miércoles 2 de diciembre de 2026, 10:00 en Guatemala.
const AHORA = '2026-12-02T16:00:00.000Z'

const rosa: Actor = { tipo: 'proveedor', id: 'p-rosa', nombre: 'Rosa Méndez' }
const carmen: Actor = { tipo: 'proveedor', id: 'p-carmen', nombre: 'Carmen Xicará' }
const lidia: Actor = { tipo: 'proveedor', id: 'p-lidia', nombre: 'Lidia Choc' }
const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía' }
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Gabriela Castillo' }
const archivo = { nombre: 'b.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 1000 }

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
    referencias: 'Portón verde',
    acceso: { tipo: 'directo', instrucciones: '' },
    coordenadas: null,
    personasDeConfianza: [],
  },
  archivada: false,
  creadaEn: AHORA,
  actualizadaEn: AHORA,
}

/** Servicio ya hecho (o en otro estado) con Rosa, armado directo en la semilla. */
function hecho(
  id: string,
  fecha: string,
  over: { estado?: Estado; proveedorId?: string; monto?: number; comentario?: string; propina?: number } = {},
): Solicitud {
  const { solicitud } = crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'express', cantidad: 1 }],
      fecha,
      turno: 'manana',
      metodoPago: 'tarjeta',
      aceptaPrivacidad: true,
    },
    { id, codigo: `FX-${id}`, token: `tok-${id}` },
    {
      actor: cliente,
      ahora: AHORA,
      clienteId: 'c1',
      hogarSnapshot: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, municipioId: 'guatemala', zona: 10 },
    },
  )
  const proveedorId = over.proveedorId ?? 'p-rosa'
  return {
    ...solicitud,
    estado: over.estado ?? 'cerrada',
    proveedorId,
    cotizaciones: [
      {
        version: 1,
        montoCentavos: over.monto ?? 400_00,
        detalle: 'Limpieza',
        creadaPor: agente,
        creadaEn: AHORA,
        vigente: true,
        aceptadaEn: AHORA,
      },
    ],
    evaluacion:
      over.comentario != null
        ? { estrellas: 5, comentario: over.comentario, creadaEn: `${fecha}T20:00:00.000Z`, etiquetas: ['Puntual'] }
        : null,
    propina: over.propina
      ? {
          montoCentavos: over.propina,
          metodo: 'transferencia',
          proveedorId,
          paraPersonalCentavos: over.propina,
          en: AHORA,
          pagadaAlPersonalEn: null,
        }
      : null,
  }
}

function mundo(solicitudes: Solicitud[] = []) {
  let ahora = AHORA
  const semilla: EstadoDemo = {
    ...crearSemilla(),
    clientes: [{ id: 'c1', nombre: 'Gabriela Castillo López', telefono: '55551234', correo: null }],
    hogares: [casa],
    solicitudes,
  }
  let n = 0
  const r = new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => semilla,
    reloj: () => ahora,
    config: { ...FIXO_CONFIG, modos: { ...FIXO_CONFIG.modos, disponibles: ['rapido', 'ofertas'] } },
    generarId: () => `id-${++n}`,
  })
  return { r, mover: (iso: string) => (ahora = iso) }
}

async function ok<T>(p: Promise<{ ok: true; valor: T } | { ok: false; error: { mensaje: string } }>) {
  const r = await p
  if (!r.ok) throw new Error(r.error.mensaje)
  return r.valor
}

const todaLaSemana: DisponibilidadInput = {
  semana: { '0': ['manana', 'tarde'], '1': ['manana', 'tarde'], '2': ['manana', 'tarde'], '3': ['manana', 'tarde'], '4': ['manana', 'tarde'], '5': ['manana', 'tarde'], '6': ['manana', 'tarde'] },
  municipios: ['mixco', 'guatemala'],
  diasLibres: [],
  enPausa: false,
}

async function pedir(r: MockRepository, extra: Record<string, unknown> = {}, fecha = '2026-12-07') {
  const c = await r.crearSolicitud(
    {
      idempotencyKey: crypto.randomUUID(),
      hogarId: 'h1',
      items: [{ servicioId: 'express', cantidad: 1 }],
      fecha,
      turno: 'manana',
      metodoPago: 'tarjeta',
      aceptaPrivacidad: true,
      ...extra,
    },
    cliente,
  )
  if (!c.ok) throw new Error(c.error.mensaje)
  return c.valor
}

async function pagada(r: MockRepository, extra: Record<string, unknown> = {}) {
  const s = await pedir(r, extra)
  await r.verificarHogar('h1', { metodo: 'llamada', nota: '' }, agente)
  await ok(r.ejecutar(s.id, { tipo: 'cotizar', montoCentavos: 350_00, detalle: 'Limpieza básica' }, agente))
  await ok(r.ejecutar(s.id, { tipo: 'aceptar_cotizacion', version: 1 }, cliente))
  await ok(r.ejecutar(s.id, { tipo: 'subir_comprobante', archivo }, cliente))
  await ok(r.ejecutar(s.id, { tipo: 'verificar_comprobante' }, agente))
  return s.id
}

describe('disponibilidad en el mock', () => {
  it('sin guardar, devuelve la de por defecto; la semilla trae a Lidia en pausa', async () => {
    const { r } = mundo()
    const d = await ok(r.obtenerDisponibilidad('p-rosa', rosa))
    expect(d).toMatchObject({ proveedorId: 'p-rosa', municipios: ['mixco', 'guatemala'], enPausa: false, diasLibres: [] })
    expect(d.semana[0]).toEqual([])
    expect(d.semana[1]).toEqual(['manana', 'tarde'])
    expect((await ok(r.obtenerDisponibilidad('p-lidia', lidia))).enPausa).toBe(true)
    // El equipo la ve (para asignar); otra persona o un cliente, no.
    expect((await r.obtenerDisponibilidad('p-rosa', agente)).ok).toBe(true)
    expect((await r.obtenerDisponibilidad('p-rosa', carmen)).ok).toBe(false)
    expect((await r.obtenerDisponibilidad('p-rosa', cliente)).ok).toBe(false)
    expect((await r.obtenerDisponibilidad('nadie', agente)).ok).toBe(false)
  })

  it('solo la propia persona la guarda; queda en la bitácora y sin cambios no se repite', async () => {
    const { r } = mundo()
    const g = await ok(r.guardarDisponibilidad({ ...todaLaSemana, diasLibres: ['2026-12-24'] }, rosa))
    expect(g).toMatchObject({ proveedorId: 'p-rosa', diasLibres: ['2026-12-24'], actualizadaEn: AHORA })
    expect((await ok(r.obtenerDisponibilidad('p-rosa', rosa))).semana[0]).toEqual(['manana', 'tarde'])
    const eventos = await r.bitacora({ entidadId: 'p-rosa' })
    expect(eventos.map((e) => e.accion)).toEqual(['cambiar_disponibilidad'])
    expect(eventos[0]!.actor.id).toBe('p-rosa')

    await ok(r.guardarDisponibilidad({ ...todaLaSemana, diasLibres: ['2026-12-24'] }, rosa))
    expect(await r.bitacora({ entidadId: 'p-rosa' })).toHaveLength(1)

    expect((await r.guardarDisponibilidad(todaLaSemana, agente)).ok).toBe(false)
    expect((await r.guardarDisponibilidad(todaLaSemana, cliente)).ok).toBe(false)
    const sinZona = await r.guardarDisponibilidad({ ...todaLaSemana, municipios: [] }, rosa)
    expect(sinZona.ok).toBe(false)
    if (!sinZona.ok) expect(sinZona.error.codigo).toBe('DATOS_INVALIDOS')
  })

  it('«Fixer elige» no ofrece a quien está en pausa o no trabaja ese día', async () => {
    const { r } = mundo()
    const id = await pagada(r, { personaPreferidaId: 'p-rosa' })
    const antes = await ok(r.candidatasParaOfrecer(id, agente))
    expect(antes.map((c) => c.perfil.nombrePila)).toEqual(['Rosa', 'Carmen', 'Ana', 'Cuenta'])

    await ok(r.guardarDisponibilidad({ ...todaLaSemana, enPausa: true }, rosa))
    // Carmen no trabaja los lunes.
    await ok(
      r.guardarDisponibilidad({ ...todaLaSemana, semana: { ...todaLaSemana.semana, '1': [] }, municipios: ['guatemala'] }, carmen),
    )
    const despues = await ok(r.candidatasParaOfrecer(id, agente))
    expect(despues.map((c) => c.perfil.nombrePila)).toEqual(['Ana', 'Cuenta'])

    await ok(r.ejecutar(id, { tipo: 'ofrecer_servicio' }, agente))
    expect((await r.obtenerSolicitud(id))?.ofrecimiento?.proveedorId).toBe('p-ana')
    expect(await r.listarOfrecimientos(rosa)).toHaveLength(0)
  })

  it('«Trabajos cerca» sale de su disponibilidad, pero sigue viendo lo que ya ofertó', async () => {
    const { r } = mundo()
    const s = await pedir(r, { modo: 'ofertas' })
    expect(await r.listarTrabajosCerca(rosa)).toHaveLength(1)
    expect(await r.listarTrabajosCerca(carmen)).toHaveLength(1)

    // Rosa ya ofertó y después se pone en pausa: ve su oferta. Carmen deja de trabajar en la mañana.
    await ok(r.ofertar(s.id, { montoCentavos: 300_00 }, rosa))
    await ok(r.guardarDisponibilidad({ ...todaLaSemana, enPausa: true }, rosa))
    await ok(
      r.guardarDisponibilidad({ ...todaLaSemana, semana: { ...todaLaSemana.semana, '1': ['tarde'] } }, carmen),
    )
    expect((await r.listarTrabajosCerca(rosa)).map((t) => t.solicitudId)).toEqual([s.id])
    expect(await r.listarTrabajosCerca(carmen)).toHaveLength(0)

    // Un trabajo nuevo no le llega a Rosa mientras está en pausa.
    await pedir(r, { modo: 'ofertas' }, '2026-12-08')
    expect(await r.listarTrabajosCerca(rosa)).toHaveLength(1)
    await ok(r.guardarDisponibilidad(todaLaSemana, rosa))
    expect(await r.listarTrabajosCerca(rosa)).toHaveLength(2)
  })
})

describe('ganancias, calificaciones y agenda en el mock', () => {
  const lista = () => [
    hecho('a', '2026-12-01', { comentario: 'Todo brillante, llámenme al 5555-1234', propina: 30_00 }),
    hecho('b', '2026-11-30', { comentario: 'Muy puntual' }),
    hecho('c', '2026-12-02', { estado: 'finalizada' }),
    hecho('d', '2026-12-01', { proveedorId: 'p-carmen', comentario: 'De Carmen' }),
    hecho('e', '2026-12-03', { estado: 'asignada' }),
    hecho('f', '2026-12-05', { estado: 'asignada' }),
  ]

  it('ganancias de la semana y del mes, solo para ella', async () => {
    const { r } = mundo(lista())
    const g = await ok(r.gananciasPersonal('p-rosa', rosa))
    const neto = Math.round((400_00 * (100 - FIXO_CONFIG.personal.comisionRapidoPorcentaje)) / 100)
    expect(g.hoy).toBe('2026-12-02')
    expect(g.semana).toMatchObject({ servicios: 2, propinasCentavos: 30_00, totalCentavos: 2 * neto + 30_00, porConfirmar: 1 })
    expect(g.mes).toMatchObject({ servicios: 1, totalCentavos: neto + 30_00, porConfirmar: 1 })
    expect(g.servicios.map((l) => l.codigo)).toEqual(['FX-c', 'FX-a'])
    expect((await r.gananciasPersonal('p-rosa', carmen)).ok).toBe(false)
    expect((await r.gananciasPersonal('p-rosa', agente)).ok).toBe(false)
  })

  it('calificaciones: promedio de lo que ven los clientes, etiquetas y comentarios sin datos del cliente', async () => {
    const { r } = mundo(lista())
    const c = await ok(r.calificacionesPersonal('p-rosa', rosa))
    // La base de la semilla (96 estrellas en 20) más dos de cinco.
    expect(c.reputacion).toEqual({ promedio: 4.8, calificaciones: 22, serviciosHechos: 27 })
    expect(c.calificacion).toMatchObject({ promedio: 5, calificaciones: 2, servicios: 2 })
    expect(c.calificacion.etiquetas).toEqual([{ etiqueta: 'Puntual', veces: 2 }])
    expect(c.comentarios.map((x) => [x.cliente, x.municipioId])).toEqual([
      ['Gabriela', 'guatemala'],
      ['Gabriela', 'guatemala'],
    ])
    const texto = JSON.stringify(c)
    expect(texto).not.toMatch(/Castillo|55551234|5555-1234|5a avenida|De Carmen/)
    expect((await r.calificacionesPersonal('p-rosa', carmen)).ok).toBe(false)
  })

  it('agenda de hoy y los próximos días con el nombre de pila del cliente y sus días libres', async () => {
    const { r } = mundo(lista())
    await ok(r.guardarDisponibilidad({ ...todaLaSemana, diasLibres: ['2026-12-04'] }, rosa))
    const a = await ok(r.agendaPersonal('p-rosa', rosa))
    expect(a.hoy).toBe('2026-12-02')
    expect(a.dias).toHaveLength(FIXO_CONFIG.personal.diasAgenda)
    const hoy = a.dias[0]!
    expect(hoy.turnos[0]!.servicios.map((x) => [x.solicitud.codigo, x.cliente])).toEqual([['FX-c', 'Gabriela']])
    expect(a.dias[1]!.turnos[0]!.servicios.map((x) => x.solicitud.codigo)).toEqual(['FX-e'])
    expect(a.dias[2]!.libre).toBe('dia_libre')
    expect(JSON.stringify(a)).not.toMatch(/Castillo|55551234/)
    expect((await r.agendaPersonal('p-rosa', agente)).ok).toBe(false)
  })
})
