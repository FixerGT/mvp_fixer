import { describe, expect, it } from 'vitest'
import { enlaceGoogleCalendar, textoIcs, type DatosEventoCalendario } from './calendario-externo'

const base: DatosEventoCalendario = {
  id: 'sol-1',
  titulo: 'Limpieza · Ana',
  fecha: '2026-12-07',
  turno: 'manana',
  detalle: 'Zona 10, Guatemala',
}

describe('calendario externo', () => {
  it('arma el enlace de Google con el turno de la mañana y sin calle si no hay lugar', () => {
    const url = enlaceGoogleCalendar(base)
    const params = new URL(url).searchParams
    expect(url.startsWith('https://calendar.google.com/calendar/render?')).toBe(true)
    expect(params.get('action')).toBe('TEMPLATE')
    expect(params.get('text')).toBe('Limpieza · Ana')
    expect(params.get('dates')).toBe('20261207T080000/20261207T120000')
    expect(params.get('ctz')).toBe('America/Guatemala')
    expect(params.get('details')).toBe('Zona 10, Guatemala')
    expect(params.has('location')).toBe(false)
    expect(url).not.toContain('6a avenida')
  })

  it('incluye la calle solo cuando ya se puede mostrar', () => {
    const url = enlaceGoogleCalendar({ ...base, lugar: '6a avenida 1-23' })
    expect(new URL(url).searchParams.get('location')).toBe('6a avenida 1-23')
  })

  it('el ICS omite LOCATION si no hay calle y la pone cuando sí', () => {
    const sinCalle = textoIcs([base])
    expect(sinCalle).toContain('DTSTART;TZID=America/Guatemala:20261207T080000')
    expect(sinCalle).toContain('DTEND;TZID=America/Guatemala:20261207T120000')
    expect(sinCalle).toContain('SUMMARY:Limpieza · Ana')
    expect(sinCalle).not.toContain('LOCATION')
    expect(sinCalle).not.toContain('6a avenida')

    const conCalle = textoIcs([{ ...base, lugar: '6a avenida 1-23, zona 10' }])
    expect(conCalle).toContain('LOCATION:6a avenida 1-23\\, zona 10')
  })
})
