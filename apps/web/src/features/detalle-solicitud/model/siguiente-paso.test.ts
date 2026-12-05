import { FIXO_CONFIG, type Solicitud } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { siguientePaso } from './siguiente-paso'

const cot = { version: 1, montoCentavos: 30_000, detalle: 'x', vigente: true, aceptadaEn: null }
const comp = (estado: string) => ({ nombreArchivo: 'b.jpg', estado })
const sol = (extra: Partial<Solicitud>) =>
  ({
    estado: 'solicitada',
    cotizaciones: [],
    comprobantes: [],
    llamadaCierre: null,
    evaluacion: null,
    ...extra,
  }) as unknown as Solicitud

const paso = (s: Solicitud) => siguientePaso(s, 'agente', FIXO_CONFIG)

describe('siguiente paso', () => {
  it('sigue el flujo de la solicitud', () => {
    expect(paso(sol({}))).toBe('cotizar')
    expect(paso(sol({ estado: 'cotizada', cotizaciones: [cot] as never }))).toBe('whatsapp')
    expect(paso(sol({ estado: 'confirmada' }))).toBe('whatsapp')
    expect(paso(sol({ estado: 'confirmada', comprobantes: [comp('en_revision')] as never }))).toBe(
      'verificar_comprobante',
    )
    expect(paso(sol({ estado: 'confirmada', comprobantes: [comp('verificado')] as never }))).toBe(
      'asignar',
    )
    expect(paso(sol({ estado: 'asignada', comprobantes: [comp('verificado')] as never }))).toBe(
      'whatsapp',
    )
    expect(paso(sol({ estado: 'en_curso' }))).toBe('whatsapp')
  })

  it('en finalizada el cliente confirma; el equipo da seguimiento', () => {
    const fin = { estado: 'finalizada' as const, comprobantes: [comp('verificado')] as never }
    expect(paso(sol(fin))).toBe('whatsapp')
  })

  it('en disputa toca resolver', () => {
    expect(paso(sol({ estado: 'en_disputa', disputa: { abiertaPor: { tipo: 'cliente', id: 'c', nombre: 'Ana' }, en: '', motivo: 'no_llego', detalle: 'x', resolucion: null } as never }))).toBe(
      'resolver_disputa',
    )
  })

  it('no hay paso en cerradas ni canceladas', () => {
    expect(paso(sol({ estado: 'cerrada' }))).toBeNull()
    expect(paso(sol({ estado: 'cancelada' }))).toBeNull()
  })

  it('propone verificar la casa antes de asignar', () => {
    const pagada = sol({ estado: 'confirmada', comprobantes: [comp('verificado')] as never })
    expect(siguientePaso(pagada, 'agente', FIXO_CONFIG, { verificada: false })).toBe('verificar_hogar')
    expect(siguientePaso(pagada, 'agente', FIXO_CONFIG, { verificada: true })).toBe('asignar')
    const cotizada = sol({ estado: 'cotizada', cotizaciones: [cot] as never })
    expect(siguientePaso(cotizada, 'agente', FIXO_CONFIG, { verificada: false })).toBe('verificar_hogar')
    const sinExigir = { ...FIXO_CONFIG, exigirHogarVerificado: false }
    expect(siguientePaso(pagada, 'agente', sinExigir, { verificada: false })).toBe('asignar')
  })

  it('con la llegada bloqueada propone registrarla a mano', () => {
    const bloqueada = sol({
      estado: 'asignada',
      comprobantes: [comp('verificado')] as never,
      verificacion: { bloqueada: true, intentosFallidos: 5 } as never,
    })
    expect(paso(bloqueada)).toBe('llegada_manual')
  })
})
