import { describe, expect, it } from 'vitest'
import {
  codigoCompleto,
  interpretarQr,
  limpiarCodigo,
  mensajeLlegada,
  modoInicial,
} from './llegada'

const TOKEN = '0123456789abcdef0123456789abcdef'

describe('llegada del personal', () => {
  it('solo envía un QR de Fixer de este servicio', () => {
    expect(interpretarQr(` FIXER:FX-0011:${TOKEN} `, 'FX-0011')).toEqual({
      ok: true,
      contenido: `FIXER:FX-0011:${TOKEN}`,
    })
    expect(interpretarQr(`FIXER:FX-0012:${TOKEN}`, 'FX-0011')).toEqual({ ok: false, motivo: 'otro_servicio' })
    expect(interpretarQr('https://ejemplo.com', 'FX-0011')).toEqual({ ok: false, motivo: 'no_es_de_fixer' })
  })

  it('el código son 4 números', () => {
    expect(limpiarCodigo(' 4 8-2a1 9')).toBe('4821')
    expect(codigoCompleto('482')).toBe(false)
    expect(codigoCompleto('4821')).toBe(true)
  })

  it('abre con el QR si el teléfono puede leerlo; si no, con el código', () => {
    expect(modoInicial({ bloqueada: false, puedeLeerQr: true })).toBe('qr')
    expect(modoInicial({ bloqueada: false, puedeLeerQr: false })).toBe('codigo')
    expect(modoInicial({ bloqueada: true, puedeLeerQr: true })).toBe('nadie')
  })

  it('explica los errores en palabras simples', () => {
    expect(mensajeLlegada({ codigo: 'CODIGO_INCORRECTO', mensaje: 'El código no coincide. Te quedan 4 intentos.' })).toContain(
      '4 intentos',
    )
    expect(mensajeLlegada({ codigo: 'LLEGADA_BLOQUEADA', mensaje: 'x' })).toContain('sin código')
    expect(
      mensajeLlegada({
        codigo: 'DATOS_INVALIDOS',
        mensaje: 'No pudimos guardar la foto. Tómala otra vez.',
        campos: { foto: 'No pudimos guardar la foto. Tómala otra vez.' },
      }),
    ).toBe('No pudimos guardar la foto. Tómala otra vez.')
  })
})
