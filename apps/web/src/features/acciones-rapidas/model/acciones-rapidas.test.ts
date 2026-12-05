import { describe, expect, it } from 'vitest'
import { teclaDeAtajo, type TeclaPulsada } from './atajos'
import { resumenLote } from './lote'

const tecla = (key: string, extra: Partial<TeclaPulsada> = {}): TeclaPulsada => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  etiqueta: 'BODY',
  editable: false,
  dialogoAbierto: false,
  ...extra,
})

describe('atajos de teclado', () => {
  it('una letra sola, en minúscula; flechas arriba y abajo', () => {
    expect(teclaDeAtajo(tecla('A'))).toBe('a')
    expect(teclaDeAtajo(tecla('?'))).toBe('?')
    expect(teclaDeAtajo(tecla('ArrowDown'))).toBe('ArrowDown')
    expect(teclaDeAtajo(tecla('Enter'))).toBeNull()
    expect(teclaDeAtajo(tecla('Tab'))).toBeNull()
  })

  it('nunca con Ctrl, Alt o Cmd, mientras se escribe o con un diálogo abierto', () => {
    expect(teclaDeAtajo(tecla('a', { ctrlKey: true }))).toBeNull()
    expect(teclaDeAtajo(tecla('a', { metaKey: true }))).toBeNull()
    expect(teclaDeAtajo(tecla('a', { altKey: true }))).toBeNull()
    expect(teclaDeAtajo(tecla('a', { etiqueta: 'INPUT' }))).toBeNull()
    expect(teclaDeAtajo(tecla('a', { etiqueta: 'TEXTAREA' }))).toBeNull()
    expect(teclaDeAtajo(tecla('a', { etiqueta: 'SELECT' }))).toBeNull()
    expect(teclaDeAtajo(tecla('a', { editable: true }))).toBeNull()
    expect(teclaDeAtajo(tecla('a', { dialogoAbierto: true }))).toBeNull()
  })
})

describe('resumen de acciones en lote', () => {
  it('todo bien', () => {
    expect(resumenLote('asignar', [{ codigo: 'FX-1', ok: true, detalle: 'Rosa' }])).toEqual({
      tipo: 'ok',
      texto: 'Asignaste 1 solicitud.',
    })
    expect(
      resumenLote('pago', [
        { codigo: 'FX-1', ok: true, detalle: '' },
        { codigo: 'FX-2', ok: true, detalle: '' },
      ]).texto,
    ).toBe('Verificaste 2 pagos.')
  })

  it('con fallas: cuántas salieron y el motivo de cada una', () => {
    expect(
      resumenLote('asignar', [
        { codigo: 'FX-1', ok: true, detalle: 'Rosa' },
        { codigo: 'FX-2', ok: false, detalle: 'Falta verificar la casa.' },
      ]),
    ).toEqual({ tipo: 'error', texto: 'Asignaste 1 solicitud. Sin asignar: FX-2 (Falta verificar la casa).' })
    expect(resumenLote('pago', [{ codigo: 'FX-3', ok: false, detalle: 'No hay comprobante' }]).texto).toBe(
      'Sin verificar: FX-3 (No hay comprobante).',
    )
  })
})
