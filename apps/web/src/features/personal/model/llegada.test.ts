import { describe, expect, it } from 'vitest'
import { interpretarQr, limpiarPin, mensajeParaPersonal, pinCompleto } from './llegada'

const TOKEN = 'a'.repeat(32)

describe('interpretarQr', () => {
  it('acepta el QR de Fixer de este servicio', () => {
    expect(interpretarQr(`FIXER:FX-0011:${TOKEN}`, 'FX-0011')).toEqual({ ok: true, qrToken: TOKEN })
  })

  it('rechaza el QR de otro servicio sin gastar intentos', () => {
    expect(interpretarQr(`FIXER:FX-0004:${TOKEN}`, 'FX-0011')).toEqual({
      ok: false,
      motivo: 'otro_servicio',
    })
  })

  it('rechaza lo que no es un QR de Fixer', () => {
    expect(interpretarQr('https://ejemplo.com', 'FX-0011')).toEqual({
      ok: false,
      motivo: 'no_es_de_fixer',
    })
    expect(interpretarQr('FIXER:FX-0011:corto', 'FX-0011')).toMatchObject({ ok: false })
  })
})

describe('PIN', () => {
  it('se queda con 4 números', () => {
    expect(limpiarPin(' 12-3 45')).toBe('1234')
    expect(pinCompleto('1234')).toBe(true)
    expect(pinCompleto('123')).toBe(false)
  })
})

describe('mensajeParaPersonal', () => {
  it('código incorrecto: dice cuántos intentos quedan', () => {
    expect(
      mensajeParaPersonal({
        codigo: 'CODIGO_INCORRECTO',
        mensaje: 'El código no coincide. Te quedan 4 intentos.',
      }),
    ).toEqual({ texto: 'El código no es el correcto. Te quedan 4 intentos.', llamar: false })
    expect(
      mensajeParaPersonal({
        codigo: 'CODIGO_INCORRECTO',
        mensaje: 'El código no coincide. Te quedan 1 intentos.',
      }).texto,
    ).toBe('El código no es el correcto. Te queda 1 intento.')
  })

  it('bloqueada, fuera de fecha y sin permiso piden llamar a Fixer', () => {
    for (const codigo of ['LLEGADA_BLOQUEADA', 'FUERA_DE_FECHA', 'SIN_PERMISO'] as const) {
      const m = mensajeParaPersonal({ codigo, mensaje: 'x' })
      expect(m.llamar).toBe(true)
    }
    expect(mensajeParaPersonal({ codigo: 'LLEGADA_BLOQUEADA', mensaje: '' }).texto).toContain(
      'Llama a Fixer',
    )
  })

  it('no usa palabras técnicas', () => {
    const codigos = [
      'CODIGO_INCORRECTO',
      'LLEGADA_BLOQUEADA',
      'FUERA_DE_FECHA',
      'SIN_PERMISO',
      'ESTADO_INVALIDO',
      'NO_ENCONTRADA',
    ] as const
    for (const codigo of codigos) {
      const { texto } = mensajeParaPersonal({ codigo, mensaje: 'Te quedan 2 intentos.' })
      expect(texto).not.toMatch(/\b(app|plataforma|programa|sistema|CRM)\b/i)
    }
  })
})
