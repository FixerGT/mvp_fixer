import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import { hoyEnGuatemala, sumarHoras } from '../util/tiempo'
import { accionesDisponibles, aplicar, crearSolicitud, puede, type Contexto } from './maquina'
import type { Actor, Proveedor, Solicitud } from './tipos'

const AHORA = '2026-11-28T15:00:00.000Z'
const HOY = hoyEnGuatemala(new Date(AHORA))

const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía' }

const proveedores: Proveedor[] = [
  {
    id: 'p1',
    nombre: 'Rosa',
    telefono: '55550001',
    municipios: ['mixco', 'guatemala'],
    activo: true,
    foto: null,
    identidadVerificadaEn: null,
    reclamosPerdidos: 0,
  },
  {
    id: 'p2',
    nombre: 'Marta',
    telefono: '55550002',
    municipios: ['villa-nueva'],
    activo: true,
    foto: null,
    identidadVerificadaEn: null,
    reclamosPerdidos: 0,
  },
  {
    id: 'p3',
    nombre: 'Inés',
    telefono: '55550003',
    municipios: ['mixco'],
    activo: false,
    foto: null,
    identidadVerificadaEn: null,
    reclamosPerdidos: 0,
  },
]

function nueva(over: Partial<Solicitud> = {}): Solicitud {
  const { solicitud } = crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: HOY,
      turno: 'tarde',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    { id: 's1', codigo: 'FX-0001', token: 'tok' },
    {
      actor: cliente,
      ahora: AHORA,
      clienteId: 'c1',
      hogarSnapshot: {
        tipo: 'casa',
        habitaciones: 3,
        banos: 2,
        niveles: 1,
        mascotas: false,
        municipioId: 'mixco',
        zona: 7,
      },
    },
  )
  return { ...solicitud, ...over }
}

function ctx(actor: Actor, extra: Partial<Contexto> = {}): Contexto {
  return {
    actor,
    ahora: AHORA,
    config: FIXO_CONFIG,
    solicitudes: [],
    proveedores,
    servicios: SERVICIOS_INICIALES,
    hogarVerificado: true,
    ...extra,
  }
}

function correr(s: Solicitud, pasos: Array<[Actor, Parameters<typeof aplicar>[1]]>, extra: Partial<Contexto> = {}) {
  let actual = s
  for (const [actor, accion] of pasos) {
    const r = aplicar(actual, accion, ctx(actor, extra))
    if (!r.ok) throw new Error(`${accion.tipo}: ${r.error.codigo}`)
    actual = r.valor.solicitud
  }
  return actual
}

const archivo = { nombre: 'boleta.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 120_000 }
const hastaConfirmada: Array<[Actor, Parameters<typeof aplicar>[1]]> = [
  [agente, { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Casa de 3 habitaciones' }],
  [cliente, { tipo: 'aceptar_cotizacion', version: 1 }],
]
const hastaPagada: Array<[Actor, Parameters<typeof aplicar>[1]]> = [
  ...hastaConfirmada,
  [cliente, { tipo: 'subir_comprobante', archivo }],
  [agente, { tipo: 'verificar_comprobante' }],
]

describe('flujo con cotización', () => {
  it('recorre solicitada → confirmada y deja historial', () => {
    const s = correr(nueva(), hastaConfirmada)
    expect(s.estado).toBe('confirmada')
    expect(s.historial.map((h) => h.estado)).toEqual(['solicitada', 'cotizada', 'confirmada'])
  })
})

describe('transiciones inválidas', () => {
  it('el cliente no puede cotizar', () => {
    const r = aplicar(nueva(), { tipo: 'cotizar', montoCentavos: 1, detalle: 'xxx' }, ctx(cliente))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.codigo).toBe('SIN_PERMISO')
  })

  it('no se asigna sin pago verificado cuando se paga antes', () => {
    const s = correr(nueva(), hastaConfirmada)
    const r = aplicar(s, { tipo: 'asignar', proveedorId: 'p1' }, ctx(agente))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.codigo).toBe('PAGO_PENDIENTE')
  })
})

describe('cancelación', () => {
  it('se puede cancelar antes de en curso', () => {
    const s = correr(nueva(), [...hastaPagada, [agente, { tipo: 'asignar', proveedorId: 'p1' }]])
    const r = aplicar(s, { tipo: 'cancelar', motivo: 'El cliente viaja' }, ctx(cliente))
    expect(r.ok).toBe(true)
  })

  it('no se puede cancelar en curso', () => {
    const s = correr(nueva(), [...hastaPagada, [agente, { tipo: 'asignar', proveedorId: 'p1' }]])
    const enCurso = { ...s, estado: 'en_curso' as const }
    const r = aplicar(enCurso, { tipo: 'cancelar', motivo: 'Ya no' }, ctx(cliente))
    expect(r.ok).toBe(false)
  })
})

describe('asignación', () => {
  it('rechaza proveedor inactivo o fuera de su municipio', () => {
    const s = correr(nueva(), hastaPagada)
    const inactivo = aplicar(s, { tipo: 'asignar', proveedorId: 'p3' }, ctx(agente))
    const lejos = aplicar(s, { tipo: 'asignar', proveedorId: 'p2' }, ctx(agente))
    expect(!inactivo.ok && inactivo.error.codigo).toBe('PROVEEDOR_INVALIDO')
    expect(!lejos.ok && lejos.error.codigo).toBe('PROVEEDOR_FUERA_DE_ZONA')
  })

  it('genera código de llegada al asignar', () => {
    const s = correr(nueva(), [...hastaPagada, [agente, { tipo: 'asignar', proveedorId: 'p1' }]])
    expect(s.verificacion.codigoLlegada).toMatch(/^\d{4}$/)
  })
})

describe('evaluación', () => {
  it('solo en cerrada', () => {
    const s = { ...nueva(), estado: 'finalizada' as const }
    expect(puede(s, 'evaluar', 'cliente', FIXO_CONFIG).ok).toBe(false)
    const cerrada = { ...s, estado: 'cerrada' as const }
    expect(puede(cerrada, 'evaluar', 'cliente', FIXO_CONFIG).ok).toBe(true)
  })
})

describe('accionesDisponibles', () => {
  it('muestra al cliente solo lo que puede hacer', () => {
    const s = correr(nueva(), [hastaConfirmada[0]!])
    expect(accionesDisponibles(s, 'cliente', FIXO_CONFIG)).toEqual(['aceptar_cotizacion', 'cancelar', 'reprogramar'])
  })
})