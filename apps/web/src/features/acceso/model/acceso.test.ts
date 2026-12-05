import { describe, expect, it } from 'vitest'
import { MENSAJES_ACCESO, formatearTelefono, limpiarCodigo, mensajeAcceso } from './acceso'

describe('acceso (pantallas)', () => {
  it('formatea el teléfono mientras se escribe', () => {
    expect(formatearTelefono('5555')).toBe('5555')
    expect(formatearTelefono('55550201')).toBe('5555 0201')
    expect(formatearTelefono('+502 5555-0201')).toBe('5555 0201')
    expect(formatearTelefono('555502019999')).toBe('5555 0201')
  })

  it('el código acepta solo 6 dígitos', () => {
    expect(limpiarCodigo('12a34 5678')).toBe('123456')
  })

  it('traduce los errores a mensajes simples', () => {
    expect(
      mensajeAcceso({ codigo: 'DATOS_INVALIDOS', mensaje: 'x', campos: { telefono: 'mal' } }, 'telefono'),
    ).toBe(MENSAJES_ACCESO.telefono)
    expect(
      mensajeAcceso({ codigo: 'DATOS_INVALIDOS', mensaje: 'x', campos: { codigo: 'mal' } }, 'codigo'),
    ).toBe(MENSAJES_ACCESO.codigo)
    expect(mensajeAcceso({ codigo: 'CODIGO_VENCIDO', mensaje: 'El código venció.' }, 'codigo')).toBe(
      'El código venció.',
    )
  })
})
