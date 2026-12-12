import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import type { HogarSnapshot } from '../hogar/tipos'
import { agregarExtra, cambiarBase, quitarExtra, resumen, validarItems } from './carrito'

const hogar: HogarSnapshot = {
  tipo: 'casa',
  habitaciones: 3,
  banos: 2,
  niveles: 1,
  mascotas: false,
  municipioId: 'mixco',
  zona: 7,
}

describe('validarItems', () => {
  it('exige una base y hasta 6 extras', () => {
    expect(validarItems([{ servicioId: 'express', cantidad: 1 }], SERVICIOS_INICIALES).ok).toBe(true)
    expect(
      validarItems(
        [
          { servicioId: 'express', cantidad: 1 },
          { servicioId: 'extra-patio', cantidad: 1 },
        ],
        SERVICIOS_INICIALES,
      ).ok,
    ).toBe(true)
    expect(validarItems([], SERVICIOS_INICIALES).ok).toBe(false)
    expect(
      validarItems(
        [
          { servicioId: 'express', cantidad: 1 },
          { servicioId: 'esencial', cantidad: 1 },
        ],
        SERVICIOS_INICIALES,
      ).ok,
    ).toBe(false)
  })
})

describe('carrito', () => {
  it('agregar y quitar extras', () => {
    const base = [{ servicioId: 'express', cantidad: 1 }]
    const conExtra = agregarExtra(base, 'extra-mascotas')
    expect(conExtra).toHaveLength(2)
    expect(quitarExtra(conExtra, 'extra-mascotas')).toEqual(base)
  })

  it('cambiar base conserva extras', () => {
    const items = cambiarBase(
      [
        { servicioId: 'express', cantidad: 1 },
        { servicioId: 'extra-patio', cantidad: 1 },
      ],
      'esencial',
    )
    expect(items.map((i) => i.servicioId)).toEqual(['esencial', 'extra-patio'])
  })

  it('resumen calcula líneas y tiempo', () => {
    const r = resumen(
      [
        { servicioId: 'express', cantidad: 1 },
        { servicioId: 'extra-mascotas', cantidad: 1 },
      ],
      SERVICIOS_INICIALES,
      hogar,
    )
    expect(r.lineas).toHaveLength(2)
    expect(r.minutosEstimados).toBeGreaterThan(0)
    // Express (3 cuartos, 2 baños) más el área de mascotas.
    expect(r.desdeCentavos).toBe(31_900 + 7_900)
  })
})