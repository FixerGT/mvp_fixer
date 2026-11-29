import { FIXO_CONFIG, verificacionVacia, type Solicitud } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { metodoDeLlegada, situacionLlegada, textoIntentos } from './llegada'

const sol = (estado: Solicitud['estado'], v: Partial<Solicitud['verificacion']> = {}) =>
  ({ estado, verificacion: { ...verificacionVacia('••••'), ...v } }) as Pick<
    Solicitud,
    'estado' | 'verificacion'
  >

describe('llegada en el panel', () => {
  it('espera la llegada solo con el servicio asignado', () => {
    expect(situacionLlegada(sol('asignada'))).toBe('esperando')
    expect(situacionLlegada(sol('asignada', { bloqueada: true }))).toBe('bloqueada')
    expect(situacionLlegada(sol('confirmada'))).toBe('no_aplica')
    expect(situacionLlegada(sol('en_curso'))).toBe('no_aplica')
  })

  it('cuenta los intentos contra el máximo configurado', () => {
    expect(textoIntentos(0, FIXO_CONFIG)).toBeNull()
    expect(textoIntentos(2, FIXO_CONFIG)).toBe('2 de 5 intentos fallidos')
  })

  it('entiende llegadas guardadas antes del QR', () => {
    expect(metodoDeLlegada({ codigo: 'correcto' })).toBe('codigo')
    expect(metodoDeLlegada({ codigo: 'sin_codigo' })).toBe('sin_codigo')
    expect(metodoDeLlegada({ codigo: 'correcto', metodo: 'qr' })).toBe('qr')
  })
})
