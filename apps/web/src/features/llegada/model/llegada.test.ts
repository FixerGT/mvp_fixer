import { FIXO_CONFIG, type Llegada } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { mostrarLlegada, situacionLlegada, textoIntentos } from './llegada'

const llegada = (p: Partial<Llegada> = {}): Llegada => ({
  qrToken: '••••',
  pin: '••••',
  intentosFallidos: 0,
  bloqueada: false,
  metodo: null,
  registradaEn: null,
  registradaPor: null,
  motivoManual: null,
  ...p,
})

describe('llegada en el panel', () => {
  it('se muestra cuando hay llegada o el servicio ya está asignado', () => {
    expect(mostrarLlegada({ llegada: null, estado: 'confirmada' })).toBe(false)
    expect(mostrarLlegada({ llegada: null, estado: 'asignada' })).toBe(true)
    expect(mostrarLlegada({ llegada: llegada(), estado: 'cancelada' })).toBe(true)
  })

  it('situación según el estado y los intentos', () => {
    expect(situacionLlegada({ llegada: llegada(), estado: 'asignada' })).toBe('esperando')
    expect(situacionLlegada({ llegada: llegada({ bloqueada: true }), estado: 'asignada' })).toBe(
      'bloqueada',
    )
    expect(
      situacionLlegada({
        llegada: llegada({ registradaEn: '2026-11-29T14:07:00Z', metodo: 'qr' }),
        estado: 'en_curso',
      }),
    ).toBe('registrada')
    expect(situacionLlegada({ llegada: llegada(), estado: 'cancelada' })).toBe('no_aplica')
  })

  it('intentos fallidos sobre el máximo', () => {
    expect(textoIntentos(0, FIXO_CONFIG)).toBeNull()
    expect(textoIntentos(2, FIXO_CONFIG)).toBe('2 de 5 intentos fallidos')
  })
})
