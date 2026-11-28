import { describe, expect, it } from 'vitest'
import { leerMonto } from './monto'

describe('leerMonto', () => {
  it('acepta formatos comunes', () => {
    expect(leerMonto('350')).toBe(35_000)
    expect(leerMonto('1,250.50')).toBe(125_050)
    expect(leerMonto('Q 300')).toBe(30_000)
    expect(leerMonto('0.1')).toBe(10)
  })

  it('rechaza lo que no es monto', () => {
    expect(leerMonto('')).toBeNull()
    expect(leerMonto('0')).toBeNull()
    expect(leerMonto('-5')).toBeNull()
    expect(leerMonto('abc')).toBeNull()
    expect(leerMonto('1.234')).toBeNull()
  })
})
