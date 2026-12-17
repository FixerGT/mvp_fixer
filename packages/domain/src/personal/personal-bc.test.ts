import { describe, expect, it } from 'vitest'
import { PAGO_PERSONAL_POR_DEFECTO, type PagoPersonal } from '../config/pago-personal'
import type { Solicitud } from '../solicitud/tipos'
import { lunesDeLaSemana } from '../operacion/calendario'
import { aprobarLiquidacion, calcularLiquidacion, marcarLiquidacionPagada, semanaAnterior } from './liquidacion'
import {
  avanceVerificacion,
  decidirPunto,
  puntosFaltantes,
  verificacionCompleta,
  verificacionPersonalVacia,
  PUNTOS_VERIFICACION,
} from './verificacion-personal'

const AHORA = '2026-12-21T12:00:00.000Z'

describe('verificación del personal en 7 puntos', () => {
  it('empieza con los 7 pendientes', () => {
    const v = verificacionPersonalVacia()
    expect(PUNTOS_VERIFICACION).toHaveLength(7)
    expect(puntosFaltantes(v)).toHaveLength(7)
    expect(verificacionCompleta(v)).toBe(false)
  })

  it('rechazar exige nota y las referencias exigen 2 confirmadas', () => {
    const v = verificacionPersonalVacia()
    expect(decidirPunto(v, 'dpi', { estado: 'rechazado', porUsuarioId: 'u1', ahora: AHORA }).ok).toBe(false)
    expect(decidirPunto(v, 'referencias', { estado: 'aprobado', porUsuarioId: 'u1', ahora: AHORA, referenciasConfirmadas: 1 }).ok).toBe(false)
  })

  it('solo está completa con los 7 aprobados', () => {
    let v = verificacionPersonalVacia()
    for (const p of PUNTOS_VERIFICACION) {
      const r = decidirPunto(v, p, { estado: 'aprobado', porUsuarioId: 'u1', ahora: AHORA, referenciasConfirmadas: 2 })
      expect(r.ok).toBe(true)
      if (r.ok) v = r.verificacion
      expect(verificacionCompleta(v)).toBe(p === 'gafete')
    }
    expect(avanceVerificacion(v)).toEqual({ aprobados: 7, total: 7, rechazados: [] })
  })

  it('un punto rechazado después de aprobar vuelve a bloquear', () => {
    let v = verificacionPersonalVacia()
    for (const p of PUNTOS_VERIFICACION) {
      const r = decidirPunto(v, p, { estado: 'aprobado', porUsuarioId: 'u1', ahora: AHORA, referenciasConfirmadas: 2 })
      if (r.ok) v = r.verificacion
    }
    const r = decidirPunto(v, 'antecedentes_penales', { estado: 'rechazado', porUsuarioId: 'u2', ahora: AHORA, nota: 'Vencido' })
    expect(r.ok && verificacionCompleta(r.verificacion)).toBe(false)
    expect(r.ok && avanceVerificacion(r.verificacion).rechazados).toEqual(['antecedentes_penales'])
  })
})

describe('liquidación semanal', () => {
  const pago: PagoPersonal = {
    paquetes: { 'cocina-banos': 5_000, express: 12_000, esencial: 22_000 },
    adicionales: { cuarto: 1_500, bano: 1_500, patio: 2_000, mascotas: 2_500 },
    multiplicadorDomingo: 1.5,
  }
  const servicio = (o: Partial<Solicitud> & { id: string; fecha: string }): Solicitud =>
    ({
      codigo: `FX-${o.id}`,
      estado: 'cerrada',
      proveedorId: 'p1',
      items: [{ servicioId: 'express', cantidad: 1 }],
      hogarSnapshot: { habitaciones: 3, banos: 2 },
      propina: null,
      ...o,
    }) as unknown as Solicitud

  it('la semana va de lunes a domingo y se liquida la anterior', () => {
    expect(lunesDeLaSemana('2026-12-09')).toBe('2026-12-07')
    expect(lunesDeLaSemana('2026-12-13')).toBe('2026-12-07') // domingo
    expect(lunesDeLaSemana('2026-12-14')).toBe('2026-12-14')
    expect(semanaAnterior('2026-12-21')).toEqual({ inicio: '2026-12-14', fin: '2026-12-20' })
  })

  it('suma servicios cerrados, paga el domingo con +50 % y agrega la propina completa', () => {
    const l = calcularLiquidacion({
      id: 'l1',
      personaId: 'p1',
      semanaInicio: '2026-12-14',
      servicios: [
        servicio({ id: '1', fecha: '2026-12-15' }),
        servicio({ id: '2', fecha: '2026-12-20', propina: { montoCentavos: 3_000, paraPersonalCentavos: 3_000, metodo: 'tarjeta', pagadaAlPersonalEn: null } as Solicitud['propina'] }), // domingo
        servicio({ id: '3', fecha: '2026-12-16', estado: 'cancelada' }),
        servicio({ id: '4', fecha: '2026-12-16', proveedorId: 'p2' }),
        servicio({ id: '5', fecha: '2026-12-22' }), // otra semana
      ],
      pago,
      ahora: AHORA,
    })
    expect(l.lineas.map((x) => x.montoCentavos)).toEqual([12_000, 18_000])
    expect(l.propinasCentavos).toBe(3_000)
    expect(l.totalCentavos).toBe(33_000)
    expect(l.faltantes).toEqual([])
    expect(l.estado).toBe('borrador')
  })

  it('cobra cuartos y baños de más según la casa y los extras pedidos', () => {
    const l = calcularLiquidacion({
      id: 'l1',
      personaId: 'p1',
      semanaInicio: '2026-12-14',
      servicios: [
        servicio({
          id: '1',
          fecha: '2026-12-15',
          hogarSnapshot: { habitaciones: 4, banos: 3 } as Solicitud['hogarSnapshot'],
          items: [
            { servicioId: 'express', cantidad: 1 },
            { servicioId: 'extra-patio', cantidad: 1 },
          ],
        }),
      ],
      pago,
      ahora: AHORA,
    })
    // 12,000 + cuarto 1,500 + baño 1,500 + patio 2,000
    expect(l.totalCentavos).toBe(17_000)
  })

  it('un servicio de una semana anterior que no se liquidó entra en la siguiente, una sola vez', () => {
    const viejo = servicio({ id: '9', fecha: '2026-12-08' })
    const l = calcularLiquidacion({ id: 'l', personaId: 'p1', semanaInicio: '2026-12-14', servicios: [viejo], pago, ahora: AHORA })
    expect(l.totalCentavos).toBe(12_000)
    const otra = calcularLiquidacion({ id: 'l', personaId: 'p1', semanaInicio: '2026-12-14', servicios: [viejo], yaLiquidadas: new Set(['9']), pago, ahora: AHORA })
    expect(otra.totalCentavos).toBe(0)
  })

  it('con montos pendientes de Edgar no se puede aprobar', () => {
    const l = calcularLiquidacion({
      id: 'l1',
      personaId: 'p1',
      semanaInicio: '2026-12-14',
      servicios: [servicio({ id: '1', fecha: '2026-12-15' })],
      pago: PAGO_PERSONAL_POR_DEFECTO,
      ahora: AHORA,
    })
    expect(l.faltantes).toEqual(['Express'])
    const r = aprobarLiquidacion(l, AHORA)
    expect(r.ok).toBe(false)
    expect(!r.ok && r.mensaje).toContain('Express')
  })

  it('aprobar y pagar, en ese orden y con referencia', () => {
    const l = calcularLiquidacion({ id: 'l1', personaId: 'p1', semanaInicio: '2026-12-14', servicios: [servicio({ id: '1', fecha: '2026-12-15' })], pago, ahora: AHORA })
    expect(marcarLiquidacionPagada(l, 'TRF-1', AHORA).ok).toBe(false)
    const a = aprobarLiquidacion(l, AHORA)
    expect(a.ok).toBe(true)
    if (!a.ok) return
    expect(marcarLiquidacionPagada(a.liquidacion, ' ', AHORA).ok).toBe(false)
    const p = marcarLiquidacionPagada(a.liquidacion, 'TRF-8841', AHORA)
    expect(p.ok && p.liquidacion).toMatchObject({ estado: 'pagada', referencia: 'TRF-8841' })
    expect(aprobarLiquidacion(a.liquidacion, AHORA).ok).toBe(false)
  })

  it('sin servicios ni propinas no hay nada que aprobar', () => {
    const l = calcularLiquidacion({ id: 'l', personaId: 'p1', semanaInicio: '2026-12-14', servicios: [], pago, ahora: AHORA })
    expect(aprobarLiquidacion(l, AHORA).ok).toBe(false)
  })
})
