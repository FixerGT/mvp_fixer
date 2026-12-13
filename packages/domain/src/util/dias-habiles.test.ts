import { describe, expect, it } from 'vitest'
import {
  diasHabilesTranscurridos,
  domingoDePascua,
  esDiaHabil,
  esFeriado,
  feriadosDe,
  seAtiende,
  sumarDiasHabiles,
  sumarHorasHabiles,
} from './dias-habiles'

describe('feriados de Guatemala', () => {
  it('calcula la Pascua', () => {
    expect(domingoDePascua(2026)).toBe('2026-04-05')
    expect(domingoDePascua(2027)).toBe('2027-03-28')
    expect(domingoDePascua(2028)).toBe('2028-04-16')
  })

  it('incluye Jueves y Viernes Santo de 2027 (25 y 26 de marzo)', () => {
    expect(feriadosDe(2027)).toContain('2027-03-25')
    expect(feriadosDe(2027)).toContain('2027-03-26')
    expect(esFeriado('2027-03-26')).toBe(true)
  })

  it('incluye los fijos', () => {
    for (const f of ['01-01', '05-01', '06-30', '09-15', '10-20', '11-01', '12-25'])
      expect(esFeriado(`2026-${f}`)).toBe(true)
    expect(esFeriado('2026-12-24')).toBe(false)
  })
})

describe('días hábiles', () => {
  it('lunes a viernes sin feriados', () => {
    expect(esDiaHabil('2026-12-11')).toBe(true) // viernes
    expect(esDiaHabil('2026-12-12')).toBe(false) // sábado
    expect(esDiaHabil('2026-12-13')).toBe(false) // domingo
    expect(esDiaHabil('2026-12-25')).toBe(false) // viernes feriado
  })

  it('suma días hábiles saltando fin de semana y feriados', () => {
    expect(sumarDiasHabiles('2026-12-09', 1)).toBe('2026-12-10')
    expect(sumarDiasHabiles('2026-12-11', 1)).toBe('2026-12-14') // viernes → lunes
    expect(sumarDiasHabiles('2026-12-11', 5)).toBe('2026-12-18')
    expect(sumarDiasHabiles('2026-12-21', 5)).toBe('2026-12-29') // salta el 25
    expect(sumarDiasHabiles('2027-03-22', 3)).toBe('2027-03-29') // salta jueves y viernes santo
    expect(sumarDiasHabiles('2026-12-09', 0)).toBe('2026-12-09')
  })

  it('cuenta los días hábiles transcurridos (el de partida no cuenta)', () => {
    expect(diasHabilesTranscurridos('2026-12-07', '2026-12-11')).toBe(4)
    expect(diasHabilesTranscurridos('2026-12-07', '2026-12-14')).toBe(5)
    expect(diasHabilesTranscurridos('2026-12-09', '2026-12-09')).toBe(0)
  })

  it('el sábado se atiende y el domingo no', () => {
    expect(seAtiende('2026-12-12')).toBe(true)
    expect(seAtiende('2026-12-13')).toBe(false)
    expect(seAtiende('2026-12-25')).toBe(false)
  })
})

// Guatemala es UTC−6: 10:00 GT = 16:00Z.
describe('horas hábiles', () => {
  it('suma dentro del mismo día', () => {
    expect(sumarHorasHabiles('2026-12-09T16:00:00.000Z', 4)).toBe('2026-12-09T20:00:00.000Z')
  })

  it('lo que sobra pasa al siguiente día de atención', () => {
    // miércoles 15:00 GT + 4 h → 2 h ese día y 2 h el jueves: jueves 10:00 GT
    expect(sumarHorasHabiles('2026-12-09T21:00:00.000Z', 4)).toBe('2026-12-10T16:00:00.000Z')
  })

  it('el sábado cuenta y el domingo no', () => {
    // viernes 16:00 GT + 4 h → 1 h el viernes y 3 h el sábado: sábado 11:00 GT
    expect(sumarHorasHabiles('2026-12-11T22:00:00.000Z', 4)).toBe('2026-12-12T17:00:00.000Z')
    // sábado 16:00 GT + 4 h → 1 h el sábado, domingo no, 3 h el lunes: lunes 11:00 GT
    expect(sumarHorasHabiles('2026-12-12T22:00:00.000Z', 4)).toBe('2026-12-14T17:00:00.000Z')
  })

  it('fuera de horario empieza a contar en la siguiente apertura', () => {
    // miércoles 20:00 GT (jueves 02:00Z) + 4 h → jueves 12:00 GT
    expect(sumarHorasHabiles('2026-12-10T02:00:00.000Z', 4)).toBe('2026-12-10T18:00:00.000Z')
    // domingo 10:00 GT + 4 h → lunes 12:00 GT
    expect(sumarHorasHabiles('2026-12-13T16:00:00.000Z', 4)).toBe('2026-12-14T18:00:00.000Z')
    // antes de abrir: miércoles 06:00 GT + 4 h → miércoles 12:00 GT
    expect(sumarHorasHabiles('2026-12-09T12:00:00.000Z', 4)).toBe('2026-12-09T18:00:00.000Z')
  })

  it('salta los feriados', () => {
    // jueves 24 dic 16:00 GT + 4 h → 1 h ese día; 25 feriado; sábado 26 08:00 + 3 h = 11:00 GT
    expect(sumarHorasHabiles('2026-12-24T22:00:00.000Z', 4)).toBe('2026-12-26T17:00:00.000Z')
  })
})
