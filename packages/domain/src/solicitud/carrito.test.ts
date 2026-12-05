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
    expect(validarItems([{ servicioId: 'limpieza-basica', cantidad: 1 }], SERVICIOS_INICIALES).ok).toBe(true)
    expect(
      validarItems(
        [
          { servicioId: 'limpieza-basica', cantidad: 1 },
          { servicioId: 'extra-refrigerador', cantidad: 1 },
        ],
        SERVICIOS_INICIALES,
      ).ok,
    ).toBe(true)
    expect(validarItems([], SERVICIOS_INICIALES).ok).toBe(false)
    expect(
      validarItems(
        [
          { servicioId: 'limpieza-basica', cantidad: 1 },
          { servicioId: 'limpieza-profunda', cantidad: 1 },
        ],
        SERVICIOS_INICIALES,
      ).ok,
    ).toBe(false)
  })
})

describe('carrito', () => {
  it('agregar y quitar extras', () => {
    const base = [{ servicioId: 'limpieza-basica', cantidad: 1 }]
    const conExtra = agregarExtra(base, 'extra-horno')
    expect(conExtra).toHaveLength(2)
    expect(quitarExtra(conExtra, 'extra-horno')).toEqual(base)
  })

  it('cambiar base conserva extras', () => {
    const items = cambiarBase(
      [
        { servicioId: 'limpieza-basica', cantidad: 1 },
        { servicioId: 'extra-ventanas', cantidad: 1 },
      ],
      'limpieza-profunda',
    )
    expect(items.map((i) => i.servicioId)).toEqual(['limpieza-profunda', 'extra-ventanas'])
  })

  it('resumen calcula líneas y tiempo', () => {
    const r = resumen(
      [
        { servicioId: 'limpieza-basica', cantidad: 1 },
        { servicioId: 'extra-planchado', cantidad: 1 },
      ],
      SERVICIOS_INICIALES,
      hogar,
    )
    expect(r.lineas).toHaveLength(2)
    expect(r.minutosEstimados).toBeGreaterThan(0)
    expect(r.desdeCentavos).toBeNull()
  })
})