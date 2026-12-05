import { describe, expect, it } from 'vitest'
import type { ServicioCatalogo } from '../catalogo/servicios'
import type { HogarSnapshot } from './tipos'
import { estimarServicio } from './estimacion'

const basica: ServicioCatalogo = {
  id: 'limpieza-basica',
  oficio: 'limpieza',
  nombre: 'Limpieza básica',
  descripcion: '',
  precioDesdeCentavos: 25_000,
  tipo: 'base',
  minutosMinimos: 180,
  activo: true,
}

const profunda: ServicioCatalogo = {
  id: 'limpieza-profunda',
  oficio: 'limpieza',
  nombre: 'Limpieza profunda',
  descripcion: '',
  precioDesdeCentavos: null,
  tipo: 'base',
  minutosMinimos: 240,
  activo: true,
}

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
  it('clasifica un apartamento pequeño', () => {
    const r = estimarServicio(snap(), basica)
    expect(r.tamano).toBe('pequeno')
    expect(r.personas).toBe(1)
    expect(r.montoDesdeCentavos).toBe(25_000)
  })

  it('sube a grande con más habitaciones y niveles', () => {
    const r = estimarServicio(
      snap({ tipo: 'casa', habitaciones: 4, banos: 3, niveles: 2, mascotas: true }),
      basica,
    )
    expect(r.tamano).toBe('grande')
    expect(r.personas).toBe(2)
    expect(r.factores.length).toBeGreaterThan(2)
    expect(r.factores.some((f) => f.concepto.includes('m²'))).toBe(false)
  })

  it('la profunda multiplica horas y no inventa monto sin precio', () => {
    const r = estimarServicio(snap({ tipo: 'casa', habitaciones: 3, banos: 2 }), profunda)
    expect(r.horas.min).toBeGreaterThan(3)
    expect(r.montoDesdeCentavos).toBeNull()
  })
})