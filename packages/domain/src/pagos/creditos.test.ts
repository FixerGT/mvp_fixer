import { describe, expect, it } from 'vitest'
import { nuevoCredito, planAplicarCredito, saldoDisponible, vencimientoDeCredito, type Credito } from './creditos'
import { enlaceDePagoValido, estadoTrasReembolso, pagoNuevo, reembolsable, totalPagado, type Pago } from './pago'

const AHORA = '2026-12-20T15:00:00.000Z'
const credito = (o: Partial<Credito> & { id: string }): Credito => ({
  clienteId: 'c1',
  montoCentavos: 10_000,
  saldoCentavos: 10_000,
  origen: 'cancelacion',
  solicitudOrigenId: null,
  venceEn: null,
  creadoEn: '2026-12-01T00:00:00.000Z',
  ...o,
})

describe('créditos', () => {
  it('un crédito de sin acceso vence a los 30 días, a la medianoche de Guatemala', () => {
    // 20 dic 09:00 GT + 30 días → vence al terminar el 19 ene (medianoche del 20 = 06:00Z)
    expect(vencimientoDeCredito(AHORA, 30)).toBe('2027-01-20T06:00:00.000Z')
    const c = nuevoCredito({ id: 'k1', clienteId: 'c1', montoCentavos: 27_450, origen: 'sin_acceso', diasVigencia: 30 }, AHORA)
    expect(c).toMatchObject({ saldoCentavos: 27_450, venceEn: '2027-01-20T06:00:00.000Z' })
  })

  it('el de una cancelación con 24 h no vence', () => {
    expect(nuevoCredito({ id: 'k', clienteId: 'c1', montoCentavos: 100, origen: 'cancelacion' }, AHORA).venceEn).toBeNull()
  })

  it('no admite montos que no sean positivos y enteros', () => {
    expect(() => nuevoCredito({ id: 'k', clienteId: 'c1', montoCentavos: 0, origen: 'equipo' }, AHORA)).toThrow()
    expect(() => nuevoCredito({ id: 'k', clienteId: 'c1', montoCentavos: 10.5, origen: 'equipo' }, AHORA)).toThrow()
  })

  it('un crédito vencido no se aplica ni cuenta en el saldo', () => {
    const vencido = credito({ id: 'v', venceEn: '2026-12-19T06:00:00.000Z' })
    const bueno = credito({ id: 'b', montoCentavos: 5_000, saldoCentavos: 5_000 })
    expect(saldoDisponible([vencido, bueno], 'c1', AHORA)).toBe(5_000)
    const plan = planAplicarCredito([vencido, bueno], 'c1', 31_900, AHORA)
    expect(plan).toEqual({ aplicadoCentavos: 5_000, usos: [{ creditoId: 'b', centavos: 5_000 }], porCobrarCentavos: 26_900 })
  })

  it('gasta primero el que vence antes y deja para el final el que no vence', () => {
    const sinVencer = credito({ id: 'a', creadoEn: '2026-11-01T00:00:00.000Z' })
    const pronto = credito({ id: 'b', venceEn: '2027-01-05T06:00:00.000Z' })
    const tarde = credito({ id: 'c', venceEn: '2027-02-05T06:00:00.000Z' })
    const plan = planAplicarCredito([sinVencer, tarde, pronto], 'c1', 15_000, AHORA)
    expect(plan.usos).toEqual([
      { creditoId: 'b', centavos: 10_000 },
      { creditoId: 'c', centavos: 5_000 },
    ])
  })

  it('nunca aplica más que el total y cubre el pago por completo si alcanza', () => {
    const plan = planAplicarCredito([credito({ id: 'a', saldoCentavos: 90_000, montoCentavos: 90_000 })], 'c1', 31_900, AHORA)
    expect(plan).toMatchObject({ aplicadoCentavos: 31_900, porCobrarCentavos: 0 })
  })

  it('no usa créditos de otro cliente', () => {
    expect(planAplicarCredito([credito({ id: 'x', clienteId: 'c2' })], 'c1', 5_000, AHORA).aplicadoCentavos).toBe(0)
  })
})

describe('pago', () => {
  const pagado: Pago = { ...pagoNuevo(31_900), estado: 'pagado', pagadoEn: AHORA, montoCentavos: 21_900, creditoAplicadoCentavos: 10_000 }

  it('el total pagado suma tarjeta y crédito', () => {
    expect(totalPagado(pagado)).toBe(31_900)
    expect(totalPagado(pagoNuevo(31_900))).toBe(0)
  })

  it('reembolsa hasta lo pagado y cambia el estado', () => {
    const parcial: Pago = { ...pagado, reembolsos: [{ montoCentavos: 3_190, motivo: 'x', en: AHORA, referencia: 'R1', destino: 'tarjeta' }] }
    expect(reembolsable(parcial)).toBe(28_710)
    expect(estadoTrasReembolso(parcial)).toBe('reembolsado_parcial')
    const total: Pago = { ...pagado, reembolsos: [{ montoCentavos: 31_900, motivo: 'x', en: AHORA, referencia: 'R2', destino: 'tarjeta' }] }
    expect(estadoTrasReembolso(total)).toBe('reembolsado')
    expect(estadoTrasReembolso(pagado)).toBe('pagado')
  })

  it('solo acepta enlaces https de un dominio y sin credenciales', () => {
    expect(enlaceDePagoValido('https://pagos.banco.com.gt/p/abc123')).toBe(true)
    expect(enlaceDePagoValido('http://pagos.banco.com.gt/p/abc')).toBe(false)
    expect(enlaceDePagoValido('javascript:alert(1)')).toBe(false)
    expect(enlaceDePagoValido('https://usuario:clave@pagos.banco.com/p')).toBe(false)
    expect(enlaceDePagoValido('https://localhost/p')).toBe(false)
    expect(enlaceDePagoValido('pagos.banco.com')).toBe(false)
  })
})
