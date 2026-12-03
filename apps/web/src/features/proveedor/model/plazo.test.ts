import { describe, expect, it } from 'vitest'
import { plazoRestante } from './plazo'

const AHORA = new Date('2026-12-02T16:00:00.000Z')

describe('plazo para responder', () => {
  it('da los minutos y las horas que faltan, redondeando hacia arriba', () => {
    expect(plazoRestante('2026-12-02T16:42:00.000Z', AHORA)).toEqual({
      vencido: false,
      minutos: 42,
      resto: '42 min',
      urgente: false,
    })
    expect(plazoRestante('2026-12-02T17:05:00.000Z', AHORA).resto).toBe('1 h 5 min')
    expect(plazoRestante('2026-12-02T18:00:00.000Z', AHORA).resto).toBe('2 h')
    expect(plazoRestante('2026-12-02T16:00:30.000Z', AHORA)).toMatchObject({ minutos: 1, urgente: true })
  })

  it('marca lo vencido', () => {
    expect(plazoRestante('2026-12-02T16:00:00.000Z', AHORA)).toEqual({
      vencido: true,
      minutos: 0,
      resto: '',
      urgente: true,
    })
    expect(plazoRestante('no-es-fecha', AHORA).vencido).toBe(true)
  })
})
