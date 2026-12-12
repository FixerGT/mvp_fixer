import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import type { HogarSnapshot } from './tipos'
import { estimarServicio } from './estimacion'

const servicio = (id: string) => SERVICIOS_INICIALES.find((s) => s.id === id)!

const snap = (over: Partial<HogarSnapshot> = {}): HogarSnapshot => ({
  tipo: 'apartamento',
  habitaciones: 2,
  banos: 1,
  niveles: 1,
  mascotas: false,
  municipioId: 'guatemala',
  zona: 10,
  ...over,
})

describe('estimarServicio', () => {
  it('Express para un apartamento pequeño cuesta el paquete tal cual', () => {
    const r = estimarServicio(snap(), servicio('express'))
    expect(r.tamano).toBe('pequeno')
    expect(r.personas).toBe(1)
    expect(r.horas).toEqual({ min: 4, max: 4 })
    expect(r.montoDesdeCentavos).toBe(31_900)
  })

  it('suma los cuartos y baños que pasan de lo incluido', () => {
    const r = estimarServicio(snap({ tipo: 'casa', habitaciones: 4, banos: 3 }), servicio('express'))
    expect(r.montoDesdeCentavos).toBe(31_900 + 5_900 + 5_900)
    expect(r.factores.map((f) => f.concepto)).toEqual(['4 habitaciones', '3 baños'])
  })

  it('usa la tarifa de domingo si se pasa la fecha', () => {
    const r = estimarServicio(snap(), servicio('esencial'), '2026-12-13')
    expect(r.montoDesdeCentavos).toBe(78_900)
  })

  it('una casa de dos niveles se cotiza a mano', () => {
    const r = estimarServicio(snap({ tipo: 'casa', niveles: 2 }), servicio('esencial'))
    expect(r.montoDesdeCentavos).toBeNull()
    expect(r.factores.some((f) => f.concepto === '2 niveles')).toBe(true)
  })

  it('Cocina y baños no cobra cuartos', () => {
    const r = estimarServicio(snap({ habitaciones: 4 }), servicio('cocina-banos'))
    expect(r.montoDesdeCentavos).toBe(12_900)
  })
})
