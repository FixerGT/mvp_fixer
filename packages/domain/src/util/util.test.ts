import { describe, expect, it } from 'vitest'
import { aCentavos, formatoQ } from './dinero'
import { enlaceWhatsApp, esTelefonoGT, formatoTelefono, normalizarTelefono } from './telefono'
import { formatoFechaHora, formatoHora, hoyEnGuatemala, sumarDias } from './tiempo'
import { diferencias } from './diferencias'

describe('dinero', () => {
  it('formatea quetzales', () => {
    expect(formatoQ(125000)).toBe('Q 1,250.00')
    expect(formatoQ(35050)).toBe('Q 350.50')
    expect(aCentavos(350.5)).toBe(35050)
  })
  it('rechaza decimales en centavos', () => {
    expect(() => formatoQ(10.5)).toThrow()
  })
})

describe('tiempo de Guatemala', () => {
  it('muestra la hora en UTC-6', () => {
    // 20:05 UTC = 2:05 p. m. en Guatemala
    expect(formatoFechaHora('2026-11-28T20:05:00Z')).toMatch(/2:05/)
    // 15:05 UTC son las 9:05 en Guatemala, sin importar la zona del teléfono.
    expect(formatoHora('2026-11-28T15:05:00Z')).toMatch(/^9:05/)
  })
  it('la fecha de hoy cambia a medianoche de Guatemala, no de UTC', () => {
    // 03:00 UTC del 29 = 21:00 del 28 en Guatemala
    expect(hoyEnGuatemala(new Date('2026-11-29T03:00:00Z'))).toBe('2026-11-28')
  })
  it('suma días', () => {
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02')
  })
})

describe('teléfono', () => {
  it('normaliza y valida números de Guatemala', () => {
    expect(normalizarTelefono('+502 5555-1234')).toBe('55551234')
    expect(esTelefonoGT('5555 1234')).toBe(true)
    expect(esTelefonoGT('1234')).toBe(false)
    expect(formatoTelefono('55551234')).toBe('5555 1234')
  })
  it('arma el enlace de WhatsApp', () => {
    expect(enlaceWhatsApp('5555 1234', 'Hola Ana')).toBe('https://wa.me/50255551234?text=Hola%20Ana')
  })
})

describe('diferencias', () => {
  it('devuelve solo lo que cambió', () => {
    expect(diferencias({ a: 1, b: 2 }, { a: 1, b: 3 })).toEqual({ antes: { b: 2 }, despues: { b: 3 } })
    expect(diferencias({ a: 1 }, { a: 1 })).toEqual({ antes: null, despues: null })
  })
})
