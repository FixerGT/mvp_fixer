import { describe, expect, it } from 'vitest'
import { etiquetaDia, resumenInmueble } from './presentacion'

describe('resumenInmueble', () => {
  it('singulares, niveles y mascotas', () => {
    expect(
      resumenInmueble({
        tipo: 'apartamento',
        habitaciones: 1,
        banos: 1,
        niveles: 1,
        mascotas: false,
        notas: '',
      }),
    ).toBe('Apartamento · 1 habitación · 1 baño · sin mascotas')
    expect(
      resumenInmueble({
        tipo: 'casa',
        habitaciones: 3,
        banos: 2,
        niveles: 2,
        mascotas: true,
        notas: '',
      }),
    ).toBe('Casa · 3 habitaciones · 2 baños · 2 niveles · con mascotas')
  })
})

describe('etiquetaDia', () => {
  it('dice hoy y mañana, y después la fecha completa', () => {
    expect(etiquetaDia('2026-11-28', '2026-11-28')).toBe('Hoy')
    expect(etiquetaDia('2026-11-29', '2026-11-28')).toBe('Mañana')
    expect(etiquetaDia('2026-12-03', '2026-11-28')).toBe('Jueves, 3 de diciembre')
  })

  it('cruza el fin de mes y de año', () => {
    expect(etiquetaDia('2027-01-01', '2026-12-31')).toBe('Mañana')
  })
})
