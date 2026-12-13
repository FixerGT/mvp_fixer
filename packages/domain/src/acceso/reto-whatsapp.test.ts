import { describe, expect, it } from 'vitest'
import {
  REGLAS_RETO,
  enlaceWaMe,
  evaluarMensajeReto,
  extraerFrase,
  generarFrase,
  puedePedirReto,
  venceEnReto,
  type RetoWhatsapp,
} from './reto-whatsapp'

const AHORA = '2026-12-14T15:00:00.000Z'
const reto: RetoWhatsapp = {
  id: 'r1',
  telefono: '55551234',
  tipo: 'cliente',
  hashFrase: 'h-ok',
  creadoEn: AHORA,
  venceEn: venceEnReto(AHORA),
  cumplidoEn: null,
}

describe('frase del reto', () => {
  it('tiene prefijo y 6 caracteres sin ambiguos', () => {
    let i = 0
    const f = generarFrase(() => i++ % 29)
    expect(f).toMatch(/^FX-[A-Z2-9]{6}$/)
    expect(f).not.toMatch(/[01ILOUV]/)
  })
  it('se extrae de una oración, en minúsculas o con espacios', () => {
    expect(extraerFrase('Mi código Fixer es FX-7KQ2MD')).toBe('FX-7KQ2MD')
    expect(extraerFrase('hola, mi codigo fixer es fx-7kq2md gracias')).toBe('FX-7KQ2MD')
    expect(extraerFrase('fx 7kq2md')).toBe('FX-7KQ2MD')
    expect(extraerFrase('FX-7KQ2')).toBeNull()
    expect(extraerFrase('quiero limpiar mi casa')).toBeNull()
  })
})

describe('evaluarMensajeReto', () => {
  const buen = { telefonoRemitente: '55551234', hashFrase: 'h-ok', ahora: AHORA }
  it('cumple con el mismo número, a tiempo y con la frase', () => {
    expect(evaluarMensajeReto(reto, buen)).toEqual({ ok: true })
  })
  it('vence a los 10 minutos', () => {
    expect(REGLAS_RETO.vigenciaMinutos).toBe(10)
    const tarde = new Date(Date.parse(AHORA) + 10 * 60_000 + 1000).toISOString()
    expect(evaluarMensajeReto(reto, { ...buen, ahora: tarde })).toEqual({ ok: false, motivo: 'vencido' })
  })
  it('un mensaje de otro número no entra', () => {
    expect(evaluarMensajeReto(reto, { ...buen, telefonoRemitente: '44449999' })).toEqual({ ok: false, motivo: 'otro_numero' })
  })
  it('una frase equivocada no entra', () => {
    expect(evaluarMensajeReto(reto, { ...buen, hashFrase: 'otro' })).toEqual({ ok: false, motivo: 'no_coincide' })
  })
  it('sirve una sola vez', () => {
    expect(evaluarMensajeReto({ ...reto, cumplidoEn: AHORA }, buen)).toEqual({ ok: false, motivo: 'ya_usado' })
  })
})

describe('límites y enlace', () => {
  it('5 retos por hora y teléfono', () => {
    expect(puedePedirReto(4)).toBe(true)
    expect(puedePedirReto(5)).toBe(false)
  })
  it('el enlace de wa.me lleva el mensaje escrito', () => {
    const e = enlaceWaMe('50230003380', 'FX-7KQ2MD')
    expect(e).toBe('https://wa.me/50230003380?text=Mi%20c%C3%B3digo%20Fixer%20es%20FX-7KQ2MD')
  })
})
