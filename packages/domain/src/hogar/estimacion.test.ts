import { describe, expect, it } from 'vitest'
import type { ServicioCatalogo } from '../catalogo/servicios'
import { estimarServicio } from './estimacion'

const basica: ServicioCatalogo = {
  id: 'limpieza-basica',
  oficio: 'limpieza',
  nombre: 'Limpieza básica',
  descripcion: '',
  precioDesdeCentavos: 25_000,
  activo: true,
}

const profunda: ServicioCatalogo = {
  id: 'limpieza-profunda',
  oficio: 'limpieza',
  nombre: 'Limpieza profunda',
  descripcion: '',
  precioDesdeCentavos: null,
  activo: true,
}

describe('estimarServicio', () => {
  it('clasifica un apartamento pequeño', () => {
    const r = estimarServicio(
      { tipo: 'apartamento', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, notas: '' },
      65,
      basica,
    )
    expect(r.tamano).toBe('pequeno')
    expect(r.personas).toBe(1)
    expect(r.montoDesdeCentavos).toBe(25_000)
  })

  it('sube a mediano o grande con más habitaciones y m²', () => {
    const r = estimarServicio(
      { tipo: 'casa', habitaciones: 4, banos: 3, niveles: 2, mascotas: true, notas: '' },
      140,
      basica,
    )
    expect(r.tamano).toBe('grande')
    expect(r.personas).toBe(2)
    expect(r.factores.length).toBeGreaterThan(2)
  })

  it('la profunda multiplica horas y no inventa monto sin precio', () => {
    const r = estimarServicio(
      { tipo: 'casa', habitaciones: 3, banos: 2, niveles: 1, mascotas: false, notas: '' },
      null,
      profunda,
    )
    expect(r.horas.min).toBeGreaterThan(3)
    expect(r.montoDesdeCentavos).toBeNull()
  })
})