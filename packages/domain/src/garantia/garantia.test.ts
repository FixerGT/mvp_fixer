import { describe, expect, it } from 'vitest'
import { POLITICAS_CLIENTE } from '../config/politicas'
import { estadoPlazo, fechaGt, finDelDiaGt, vencimientoAcuse, vencimientoRespuestaRepaso, ventanaGarantiaHasta } from './plazos'
import { acusarQueja, crearQueja, plazosDeQueja, quejasUrgentes, resolverQueja } from './quejas'

const G = POLITICAS_CLIENTE.garantia
// 2026-12-09 es miércoles. 10:00 GT = 16:00Z.
const MIERCOLES = '2026-12-09T16:00:00.000Z'

describe('plazos', () => {
  it('la fecha y el fin del día son de Guatemala', () => {
    expect(fechaGt('2026-12-10T03:00:00.000Z')).toBe('2026-12-09')
    expect(finDelDiaGt('2026-12-09')).toBe('2026-12-10T05:59:59.999Z')
  })

  it('acuse: 1 día hábil, hasta el final de ese día', () => {
    expect(vencimientoAcuse(MIERCOLES, 1)).toBe('2026-12-11T05:59:59.999Z') // jueves 10 a las 23:59 GT
  })

  it('una queja del viernes se acusa el lunes (el fin de semana no cuenta)', () => {
    expect(vencimientoAcuse('2026-12-11T16:00:00.000Z', 1)).toBe('2026-12-15T05:59:59.999Z')
  })

  it('el repaso se responde en 4 horas de atención', () => {
    expect(vencimientoRespuestaRepaso(MIERCOLES, G.horasRespuestaRepaso)).toBe('2026-12-09T20:00:00.000Z')
    // viernes 16:00 GT: 1 hora ese día y 3 el sábado → sábado 11:00 GT
    expect(vencimientoRespuestaRepaso('2026-12-11T22:00:00.000Z', 4)).toBe('2026-12-12T17:00:00.000Z')
  })

  it('la ventana de garantía son 48 horas desde la salida', () => {
    expect(ventanaGarantiaHasta('2026-12-09T20:00:00.000Z', G.horasVentana)).toBe('2026-12-11T20:00:00.000Z')
  })

  it('estado del plazo', () => {
    expect(estadoPlazo('2026-12-10T00:00:00Z', null, '2026-12-09T00:00:00Z')).toBe('a_tiempo')
    expect(estadoPlazo('2026-12-10T00:00:00Z', null, '2026-12-09T21:00:00Z')).toBe('por_vencer')
    expect(estadoPlazo('2026-12-10T00:00:00Z', null, '2026-12-10T00:00:01Z')).toBe('vencido')
    expect(estadoPlazo('2026-12-10T00:00:00Z', '2026-12-09T10:00:00Z', '2026-12-20T00:00:00Z')).toBe('cumplido')
  })
})

describe('quejas', () => {
  const nueva = (id: string, creadaEn = MIERCOLES) =>
    crearQueja({ id, clienteId: 'c1', canal: 'web', solicitudId: 's1', texto: 'Quedó sucia la cocina', adjuntos: [] }, creadaEn, G)

  it('nace con acuse en 1 día hábil y resolución en 5', () => {
    const q = nueva('q1')
    expect(q.venceAcuse).toBe('2026-12-11T05:59:59.999Z')
    expect(q.venceResolucion).toBe('2026-12-17T05:59:59.999Z') // 5 días hábiles: 10, 11, 14, 15, 16
    expect(q.acuseEn).toBeNull()
  })

  it('se acusa una sola vez y se resuelve con una explicación', () => {
    const q = nueva('q1')
    const a = acusarQueja(q, '2026-12-09T17:00:00.000Z')
    expect(acusarQueja(a, '2026-12-10T00:00:00.000Z').acuseEn).toBe('2026-12-09T17:00:00.000Z')
    expect(resolverQueja(a, 'corto', MIERCOLES).ok).toBe(false)
    const r = resolverQueja(a, 'Se repasó la cocina y se llamó a la clienta.', '2026-12-10T17:00:00.000Z')
    expect(r.ok && r.queja.resueltaEn).toBe('2026-12-10T17:00:00.000Z')
    expect(r.ok && resolverQueja(r.queja, 'otra vez más', MIERCOLES).ok).toBe(false)
  })

  it('ordena las urgentes: vencidas primero y no incluye las resueltas', () => {
    const vieja = nueva('vieja', '2026-12-01T16:00:00.000Z')
    const reciente = nueva('reciente', '2026-12-09T16:00:00.000Z')
    const resuelta = { ...nueva('resuelta', '2026-11-20T16:00:00.000Z'), resueltaEn: '2026-11-25T00:00:00.000Z' }
    const ahora = '2026-12-10T20:00:00.000Z' // al reciente le faltan ~10 h para el acuse
    expect(plazosDeQueja(vieja, ahora).acuse).toBe('vencido')
    expect(quejasUrgentes([reciente, resuelta, vieja], ahora).map((q) => q.id)).toEqual(['vieja', 'reciente'])
  })
})
