import { describe, expect, it } from 'vitest'
import { encolar, leerCola, guardarCola, quitarDeCola, drenarCola, type AccionEnCola } from './cola'

const CLAVE = 'test-cola'

describe('cola proveedor', () => {
  it('mantiene el orden y no duplica idempotencyKey', () => {
    guardarCola(CLAVE, [])
    const a: AccionEnCola = {
      idempotencyKey: 'k1',
      solicitudId: 's1',
      en: '2026-01-01T10:00:00.000Z',
      accion: { tipo: 'subir_foto', momento: 'antes', foto: { id: 'f1', momento: 'antes', tomadaEn: '', tipoMime: 'image/webp', miniatura: 'x' } },
    }
    const b = { ...a, idempotencyKey: 'k2', solicitudId: 's1' }
    encolar(CLAVE, a)
    encolar(CLAVE, a)
    encolar(CLAVE, b)
    expect(leerCola(CLAVE).map((x) => x.idempotencyKey)).toEqual(['k1', 'k2'])
  })

  it('reintenta sin duplicar y quita las enviadas', async () => {
    guardarCola(CLAVE, [])
    encolar(CLAVE, {
      idempotencyKey: 'k1',
      solicitudId: 's1',
      en: '2026-01-01T10:00:00.000Z',
      accion: { tipo: 'registrar_salida', en: '2026-01-01T12:00:00.000Z' },
    })
    const llamadas: string[] = []
    await drenarCola(
      CLAVE,
      async (id) => {
        llamadas.push(id)
        return { ok: true }
      },
      true,
    )
    expect(llamadas).toEqual(['s1'])
    expect(leerCola(CLAVE)).toEqual([])
  })

  it('no drena sin conexión', async () => {
    guardarCola(CLAVE, [{
      idempotencyKey: 'k3',
      solicitudId: 's2',
      en: '2026-01-01T10:00:00.000Z',
      accion: { tipo: 'registrar_salida', en: '2026-01-01T12:00:00.000Z' },
    }])
    await drenarCola(CLAVE, async () => ({ ok: true }), false)
    expect(leerCola(CLAVE)).toHaveLength(1)
    quitarDeCola(CLAVE, 'k3')
    expect(leerCola(CLAVE)).toEqual([])
  })
})