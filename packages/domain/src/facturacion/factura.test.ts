import { describe, expect, it } from 'vitest'
import { anularFactura, facturaPendiente, registrarEmision } from './factura'

const AHORA = '2026-12-20T15:00:00.000Z'
const f = facturaPendiente({ id: 'f1', solicitudId: 's1', nit: '1234567-9', nombre: 'Ana Pérez', montoCentavos: 31_900, ivaCentavos: 3_418, ahora: AHORA })
const emision = { serie: 'abc123', numero: '000123', autorizacionUuid: '3f2504e0-4f89-11d3-9a0c-0305e82c3301' }

describe('factura FEL', () => {
  it('nace pendiente y se emite una sola vez', () => {
    expect(f.estado).toBe('pendiente')
    const r = registrarEmision(f, emision, AHORA)
    expect(r.ok && r.factura).toMatchObject({ estado: 'emitida', serie: 'ABC123', autorizacionUuid: '3F2504E0-4F89-11D3-9A0C-0305E82C3301' })
    expect(r.ok && registrarEmision(r.factura, emision, AHORA)).toEqual({ ok: false, mensaje: 'Esta factura ya fue emitida o anulada.' })
  })

  it('valida serie, número y autorización', () => {
    expect(registrarEmision(f, { ...emision, serie: '' }, AHORA).ok).toBe(false)
    expect(registrarEmision(f, { ...emision, numero: '12a' }, AHORA).ok).toBe(false)
    expect(registrarEmision(f, { ...emision, autorizacionUuid: 'no-es-uuid' }, AHORA).ok).toBe(false)
  })

  it('solo se anula una factura emitida', () => {
    expect(anularFactura(f).ok).toBe(false)
    const e = registrarEmision(f, emision, AHORA)
    expect(e.ok && anularFactura(e.factura)).toMatchObject({ ok: true, factura: { estado: 'anulada' } })
  })
})
