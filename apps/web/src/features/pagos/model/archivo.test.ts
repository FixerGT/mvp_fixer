import { describe, expect, it } from 'vitest'
import { etiquetaTipo, formatoTamano } from './archivo'

describe('metadatos del comprobante', () => {
  it('formatea el tamaño', () => {
    expect(formatoTamano(500)).toBe('500 B')
    expect(formatoTamano(184_000)).toBe('180 KB')
    expect(formatoTamano(1_572_864)).toBe('1.5 MB')
  })

  it('nombra el tipo de archivo', () => {
    expect(etiquetaTipo('application/pdf')).toBe('PDF')
    expect(etiquetaTipo('image/jpeg')).toBe('Foto JPG')
  })
})
