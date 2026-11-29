import { describe, expect, it } from 'vitest'
import { MENSAJES_ACCESO, formatearTelefono, limpiarCodigo, mensajeAcceso } from './acceso'

describe('formatearTelefono', () => {
  it('agrupa de 4 en 4 y quita el código de país', () => {
    expect(formatearTelefono('41230011')).toBe('4123 0011')
    expect(formatearTelefono('+502 4123-0011')).toBe('4123 0011')
    expect(formatearTelefono('412')).toBe('412')
    expect(formatearTelefono('4123001199')).toBe('4123 0011')
  })
})

describe('limpiarCodigo', () => {
  it('deja solo 6 dígitos', () => {
    expect(limpiarCodigo('12 34-56')).toBe('123456')
    expect(limpiarCodigo('1234567')).toBe('123456')
    expect(limpiarCodigo('ab')).toBe('')
  })
})

describe('mensajeAcceso', () => {
  it('explica el límite de códigos por hora', () => {
    expect(mensajeAcceso({ codigo: 'DEMASIADOS_CODIGOS', mensaje: 'x' }, 'telefono')).toBe(
      MENSAJES_ACCESO.demasiadosCodigos,
    )
  })

  it('usa el mensaje del código vencido o con demasiados intentos', () => {
    const mensaje = 'El código venció. Pide uno nuevo.'
    expect(mensajeAcceso({ codigo: 'CODIGO_INVALIDO', mensaje }, 'codigo')).toBe(mensaje)
  })

  it('traduce los datos inválidos del campo', () => {
    const e = {
      codigo: 'DATOS_INVALIDOS' as const,
      mensaje: 'Revisa los datos',
      campos: { telefono: 'Número de 8 dígitos' } as Record<string, string>,
    }
    expect(mensajeAcceso(e, 'telefono')).toBe(MENSAJES_ACCESO.telefono)
    expect(mensajeAcceso({ ...e, campos: { codigo: 'x' } }, 'codigo')).toBe(MENSAJES_ACCESO.codigo)
    expect(mensajeAcceso({ ...e, campos: { _: 'Escribe tu nombre' } }, 'nombre')).toBe(
      'Escribe tu nombre',
    )
  })
})
