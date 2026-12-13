import { describe, expect, it } from 'vitest'
import { BLOQUEO_MS, MAX_INTENTOS, VENTANA_MS, crearLimitador } from './limite-intentos'

describe('límite de intentos de las puertas', () => {
  it('permite 10 intentos y bloquea el 11', () => {
    const l = crearLimitador(() => 1000)
    for (let i = 0; i < MAX_INTENTOS; i++) expect(l.permitir('1.1.1.1')).toBe(true)
    expect(l.permitir('1.1.1.1')).toBe(false)
  })
  it('otra IP no se ve afectada', () => {
    const l = crearLimitador(() => 1000)
    for (let i = 0; i <= MAX_INTENTOS; i++) l.permitir('1.1.1.1')
    expect(l.permitir('2.2.2.2')).toBe(true)
  })
  it('el bloqueo dura una hora y luego se libera', () => {
    let t = 0
    const l = crearLimitador(() => t)
    for (let i = 0; i <= MAX_INTENTOS; i++) l.permitir('x')
    t = BLOQUEO_MS - 1
    expect(l.permitir('x')).toBe(false)
    t = BLOQUEO_MS + 1
    expect(l.permitir('x')).toBe(true)
  })
  it('la cuenta se reinicia pasada la ventana', () => {
    let t = 0
    const l = crearLimitador(() => t)
    for (let i = 0; i < MAX_INTENTOS; i++) l.permitir('x')
    t = VENTANA_MS + 1
    expect(l.permitir('x')).toBe(true)
  })
})
