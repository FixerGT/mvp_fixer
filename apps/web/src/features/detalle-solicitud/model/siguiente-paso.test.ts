import { FIXO_CONFIG, type Solicitud } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { describirPaso, siguientePaso } from './siguiente-paso'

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

  it('en finalizada puede registrar llamada o dar seguimiento', () => {
    const fin = { estado: 'finalizada' as const, comprobantes: [comp('verificado')] as never }
    expect(['registrar_llamada', 'whatsapp']).toContain(paso(sol(fin)))
    const noContesta = sol({ ...fin, llamadaCierre: { resultado: 'no_contesta' } as never })
    expect(describirPaso('registrar_llamada', noContesta)).toMatch(/no contestó/)
    expect(['registrar_llamada', 'whatsapp']).toContain(
      paso(sol({ ...fin, llamadaCierre: { resultado: 'conforme' } as never })),
    )
  })

  it('no hay paso en cerradas ni canceladas', () => {
    expect(paso(sol({ estado: 'cerrada' }))).toBeNull()
    expect(paso(sol({ estado: 'cancelada' }))).toBeNull()
  })
})
