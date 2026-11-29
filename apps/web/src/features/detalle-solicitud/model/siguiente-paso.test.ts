import { FIXO_CONFIG, type Solicitud } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { SECCION_DEL_PASO, describirPaso, siguientePaso } from './siguiente-paso'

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
      'verificar_direccion',
    )
    const verificada = { metodo: 'llamada', nota: '', por: {}, en: '' } as never
    expect(
      paso(
        sol({
          estado: 'confirmada',
          comprobantes: [comp('verificado')] as never,
          direccionVerificada: verificada,
        }),
      ),
    ).toBe('asignar')
    expect(paso(sol({ estado: 'asignada', comprobantes: [comp('verificado')] as never }))).toBe(
      'llegada',
    )
    expect(paso(sol({ estado: 'en_curso' }))).toBe('finalizar')
  })

  it('pide la llamada de cierre antes de cerrar', () => {
    const fin = { estado: 'finalizada' as const, comprobantes: [comp('verificado')] as never }
    expect(paso(sol(fin))).toBe('registrar_llamada')
    const noContesta = sol({ ...fin, llamadaCierre: { resultado: 'no_contesta' } as never })
    expect(paso(noContesta)).toBe('registrar_llamada')
    expect(describirPaso('registrar_llamada', noContesta)).toMatch(/no contestó/)
    expect(paso(sol({ ...fin, llamadaCierre: { resultado: 'conforme' } as never }))).toBe('cerrar')
  })

  it('verificar la dirección y la llegada enlazan a su sección', () => {
    expect(SECCION_DEL_PASO.verificar_direccion).toBe('direccion')
    expect(SECCION_DEL_PASO.llegada).toBe('llegada')
  })

  it('no hay paso en cerradas ni canceladas', () => {
    expect(paso(sol({ estado: 'cerrada' }))).toBeNull()
    expect(paso(sol({ estado: 'cancelada' }))).toBeNull()
  })
})
