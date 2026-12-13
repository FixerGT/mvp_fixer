import { describe, expect, it } from 'vitest'
import { digitoVerificadorNit, validarDatosFactura, validarNit } from './nit'

describe('NIT de Guatemala', () => {
  it('calcula el dígito verificador con módulo 11', () => {
    expect(digitoVerificadorNit('1234567')).toBe('9')
    expect(digitoVerificadorNit('1000002')).toBe('K')
  })

  it('acepta el NIT con o sin guion y lo devuelve normalizado', () => {
    expect(validarNit('1234567-9')).toEqual({ ok: true, nit: '1234567-9' })
    expect(validarNit(' 12345679 ')).toEqual({ ok: true, nit: '1234567-9' })
    expect(validarNit('1000002-k')).toEqual({ ok: true, nit: '1000002-K' })
  })

  it('rechaza un dígito que no coincide, formatos raros y vacío', () => {
    expect(validarNit('1234567-8')).toEqual({ ok: false, motivo: 'digito' })
    expect(validarNit('12A4567-9')).toEqual({ ok: false, motivo: 'formato' })
    expect(validarNit('')).toEqual({ ok: false, motivo: 'vacio' })
    expect(validarNit('9')).toEqual({ ok: false, motivo: 'formato' })
  })

  it('«CF» es consumidor final', () => {
    expect(validarNit('cf')).toEqual({ ok: true, nit: 'CF' })
    expect(validarNit('C/F')).toEqual({ ok: false, motivo: 'formato' })
  })

  it('los datos de factura piden nombre salvo con consumidor final', () => {
    expect(validarDatosFactura({ nit: '1234567-9', nombre: '  Ana   Pérez ' })).toEqual({ ok: true, datos: { nit: '1234567-9', nombre: 'Ana Pérez' } })
    expect(validarDatosFactura({ nit: '1234567-9', nombre: ' ' })).toMatchObject({ ok: false, campo: 'nombre' })
    expect(validarDatosFactura({ nit: 'CF', nombre: '' })).toEqual({ ok: true, datos: { nit: 'CF', nombre: 'Consumidor final' } })
    expect(validarDatosFactura({ nit: '1234567-1', nombre: 'Ana' })).toMatchObject({ ok: false, campo: 'nit' })
  })
})
