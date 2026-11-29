import { describe, expect, it } from 'vitest'
import { TEXTOS_PERSONAL as T } from './textos'

describe('textos del personal', () => {
  it('la hora no queda con doble punto', () => {
    expect(T.listo('8:07 a. m.')).toBe('Listo, quedó registrado que llegaste a las 8:07 a. m.')
    expect(T.listo('8:07')).toBe('Listo, quedó registrado que llegaste a las 8:07.')
  })

  it('sin palabras técnicas', () => {
    const todo = Object.values(T)
      .map((v) => (typeof v === 'function' ? v('Gabriela') : v))
      .join(' ')
    expect(todo).not.toMatch(/\b(app|plataforma|programa|sistema|CRM)\b/i)
  })
})
