import { describe, expect, it } from 'vitest'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import { crearSolicitud } from '../solicitud/maquina'
import type { Actor, Estado, Solicitud } from '../solicitud/tipos'
import { comisionDe, gananciaDe, gananciasDe, netoDe, periodoMes, periodoSemana } from './ganancias'

const AHORA = '2026-12-02T16:00:00.000Z'
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }

function servicio(
  id: string,
  over: { fecha?: string; estado?: Estado; proveedorId?: string | null; monto?: number; modo?: 'rapido' | 'ofertas' } = {},
): Solicitud {
  const { solicitud } = crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: over.fecha ?? '2026-12-01',
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    { id, codigo: `FX-${id}`, token: `tok-${id}` },
    {
      actor: cliente,
      ahora: AHORA,
      clienteId: 'c1',
      hogarSnapshot: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, municipioId: 'mixco', zona: 7 },
    },
  )
  return {
    ...solicitud,
    modo: over.modo,
    estado: over.estado ?? 'cerrada',
    proveedorId: over.proveedorId === undefined ? 'p1' : over.proveedorId,
    cotizaciones: [
      {
        version: 1,
        montoCentavos: over.monto ?? 400_00,
        detalle: 'Limpieza',
        creadaEn: AHORA,
        creadaPor: { tipo: 'agente', id: 'a1', nombre: 'Lucía' },
        vigente: true,
        aceptadaEn: AHORA,
      } as Solicitud['cotizaciones'][number],
    ],
  }
}

const conPropina = (s: Solicitud, centavos: number): Solicitud => ({
  ...s,
  propina: {
    montoCentavos: centavos,
    metodo: 'transferencia',
    proveedorId: s.proveedorId ?? '',
    paraPersonalCentavos: centavos,
    en: AHORA,
    pagadaAlPersonalEn: null,
  },
})

describe('periodos', () => {
  it('la semana empieza el lunes (o el domingo, si Edgar lo pide) y el mes es el calendario', () => {
    expect(periodoSemana('2026-12-02')).toEqual({ desde: '2026-11-30', hasta: '2026-12-06' })
    expect(periodoSemana('2026-12-06')).toEqual({ desde: '2026-11-30', hasta: '2026-12-06' }) // domingo
    expect(periodoSemana('2026-12-06', 0)).toEqual({ desde: '2026-12-06', hasta: '2026-12-12' })
    expect(periodoMes('2026-12-02')).toEqual({ desde: '2026-12-01', hasta: '2026-12-31' })
    expect(periodoMes('2028-02-10')).toEqual({ desde: '2028-02-01', hasta: '2028-02-29' })
  })
})

describe('ganancias del personal', () => {
  it('usa la comisión de cada modo desde la configuración', () => {
    expect(comisionDe({ modo: 'ofertas' }, FIXO_CONFIG)).toBe(FIXO_CONFIG.modos.ofertas.comisionPorcentaje)
    expect(comisionDe({}, FIXO_CONFIG)).toBe(FIXO_CONFIG.personal.comisionRapidoPorcentaje)
    const sinComision: FixoConfig = { ...FIXO_CONFIG, personal: { ...FIXO_CONFIG.personal, comisionRapidoPorcentaje: 0 } }
    expect(gananciaDe(servicio('1'), 'p1', sinComision)?.netoCentavos).toBe(400_00)
    expect(netoDe(400_00, {}, sinComision)).toBe(400_00)
    expect(netoDe(400_00, { modo: 'ofertas' }, FIXO_CONFIG)).toBe(
      Math.round((400_00 * (100 - FIXO_CONFIG.modos.ofertas.comisionPorcentaje)) / 100),
    )
  })

  it('neto después de la comisión, propina completa y nada de otras personas', () => {
    const config: FixoConfig = { ...FIXO_CONFIG, personal: { ...FIXO_CONFIG.personal, comisionRapidoPorcentaje: 20 } }
    const l = gananciaDe(conPropina(servicio('1'), 30_00), 'p1', config)
    expect(l).toMatchObject({
      tipo: 'servicio',
      estado: 'ganado',
      precioCentavos: 400_00,
      comisionPorcentaje: 20,
      netoCentavos: 320_00,
      propinaCentavos: 30_00,
      totalCentavos: 350_00,
    })
    expect(gananciaDe(servicio('2', { proveedorId: 'p2' }), 'p1', config)).toBeNull()
    expect(gananciaDe(servicio('3', { estado: 'asignada' }), 'p1', config)).toBeNull()
  })

  it('resumen de la semana y del mes; lo por confirmar y con reclamo no suma', () => {
    const lista = [
      conPropina(servicio('a', { fecha: '2026-12-01' }), 20_00), // esta semana y este mes
      servicio('b', { fecha: '2026-11-30', modo: 'ofertas', monto: 300_00 }), // semana (lunes), mes anterior
      servicio('c', { fecha: '2026-12-02', estado: 'finalizada' }), // por confirmar
      servicio('d', { fecha: '2026-12-02', estado: 'en_disputa' }), // con reclamo
      servicio('e', { fecha: '2026-11-15' }), // otro mes
      servicio('f', { fecha: '2026-12-10' }), // otra semana del mes
      servicio('g', { fecha: '2026-12-01', proveedorId: 'p2' }), // de otra persona
    ]
    const g = gananciasDe('p1', lista, '2026-12-02', FIXO_CONFIG)
    const neto = (c: number, pct: number) => Math.round((c * (100 - pct)) / 100)
    const rapido = FIXO_CONFIG.personal.comisionRapidoPorcentaje
    const ofertas = FIXO_CONFIG.modos.ofertas.comisionPorcentaje

    expect(g.semana).toMatchObject({ desde: '2026-11-30', hasta: '2026-12-06', servicios: 2, porConfirmar: 2 })
    expect(g.semana.netoCentavos).toBe(neto(400_00, rapido) + neto(300_00, ofertas))
    expect(g.semana.propinasCentavos).toBe(20_00)
    expect(g.semana.totalCentavos).toBe(g.semana.netoCentavos + 20_00)
    expect(g.semana.porConfirmarCentavos).toBe(2 * neto(400_00, rapido))

    expect(g.mes).toMatchObject({ desde: '2026-12-01', hasta: '2026-12-31', servicios: 2, porConfirmar: 2 })
    expect(g.mes.netoCentavos).toBe(2 * neto(400_00, rapido))

    // La lista es la del mes, del más reciente al más viejo.
    expect(g.servicios.map((l) => l.codigo)).toEqual(['FX-f', 'FX-d', 'FX-c', 'FX-a'])
    expect(g.comision).toEqual({ rapidoPorcentaje: rapido, ofertasPorcentaje: ofertas })
  })

  it('suma su parte del cargo cuando el cliente canceló tarde', () => {
    const cancelada: Solicitud = {
      ...servicio('x', { estado: 'cancelada' }),
      cancelacion: {
        motivo: 'Viaje',
        por: cliente,
        en: AHORA,
        desdeEstado: 'asignada',
        cargo: { cargoCentavos: 200_00, paraPersonalCentavos: 100_00, devolucionCentavos: 200_00 },
      },
    }
    const l = gananciaDe(cancelada, 'p1', FIXO_CONFIG)
    expect(l).toMatchObject({ tipo: 'cancelacion', estado: 'ganado', netoCentavos: 100_00, comisionPorcentaje: 50 })
    const g = gananciasDe('p1', [cancelada], '2026-12-02', FIXO_CONFIG)
    expect(g.semana.servicios).toBe(0) // no es un servicio completado
    expect(g.semana.totalCentavos).toBe(100_00)
    // Sin cargo no hay nada que ganar.
    expect(gananciaDe({ ...cancelada, cancelacion: { ...cancelada.cancelacion!, cargo: null } }, 'p1', FIXO_CONFIG)).toBeNull()
  })
})
