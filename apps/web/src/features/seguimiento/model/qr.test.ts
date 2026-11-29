import { describe, expect, it } from 'vitest'
import { trazoQr } from './qr'

const CONTENIDO = `FIXER:FX-0011:${'0123456789abcdef'.repeat(2)}`

describe('trazoQr', () => {
  it('dibuja un QR cuadrado con margen', () => {
    const { lado, d } = trazoQr(CONTENIDO)
    // Versión 3 (29 módulos) para este largo con corrección M, más 4 de margen por lado.
    expect(lado).toBeGreaterThanOrEqual(21 + 8)
    expect(d.length).toBeGreaterThan(0)
  })

  it('el trazo solo lleva números y comandos de dibujo', () => {
    expect(trazoQr(CONTENIDO).d).toMatch(/^(M\d+ \d+h1v1h-1z)+$/)
  })

  it('el mismo contenido da el mismo dibujo', () => {
    expect(trazoQr(CONTENIDO)).toEqual(trazoQr(CONTENIDO))
    expect(trazoQr(CONTENIDO).d).not.toBe(trazoQr(CONTENIDO.replace('FX-0011', 'FX-0012')).d)
  })
})
