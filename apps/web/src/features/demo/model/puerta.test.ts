import { describe, expect, it } from 'vitest'
import { codigoDemoValido, cookieDemoValida, firmaDemo } from './puerta'

const SECRETO = '184623'

describe('puerta de la demo', () => {
  it('acepta solo el código de 6 dígitos configurado', () => {
    expect(codigoDemoValido(SECRETO, SECRETO)).toBe(true)
    expect(codigoDemoValido('000000', SECRETO)).toBe(false)
    expect(codigoDemoValido('18462', SECRETO)).toBe(false)
    expect(codigoDemoValido(SECRETO, '')).toBe(false)
    expect(codigoDemoValido('áááááá', SECRETO)).toBe(false)
  })

  it('la cookie vale solo si es la firma de ese código', () => {
    expect(cookieDemoValida(firmaDemo(SECRETO), SECRETO)).toBe(true)
    expect(cookieDemoValida(firmaDemo('000000'), SECRETO)).toBe(false)
    expect(cookieDemoValida(undefined, SECRETO)).toBe(false)
  })
})
