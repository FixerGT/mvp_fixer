import { describe, expect, it } from 'vitest'
import { cotizar, ivaIncluido, zonaCubierta, type EntradaCotizacion } from './tarifario'

// 2026-12-09 es miércoles; 2026-12-13 es domingo.
const base: EntradaCotizacion = {
  paquete: 'esencial',
  cuartos: 5,
  banos: 2,
  patio: false,
  mascotas: false,
  dosNiveles: false,
  municipioId: 'guatemala',
  zona: 10,
  fecha: '2026-12-09',
  turno: 'manana',
  ahora: '2026-12-08T15:00:00.000Z',
}

describe('tarifario de fixer.gt', () => {
  it('cobra el paquete tal cual si la casa cabe en lo incluido', () => {
    const c = cotizar(base)
    expect(c.ok && c.totalCentavos).toBe(54_900)
    expect(c.ok && c.tarifa).toBe('semana')
  })

  it('suma cuartos y baños que pasen de lo incluido', () => {
    const c = cotizar({ ...base, paquete: 'express', cuartos: 4, banos: 3 })
    expect(c.ok && c.totalCentavos).toBe(31_900 + 5_900 + 5_900)
    expect(c.ok && c.lineas).toHaveLength(3)
  })

  it('suma patio y mascotas', () => {
    const c = cotizar({ ...base, patio: true, mascotas: true })
    expect(c.ok && c.totalCentavos).toBe(54_900 + 6_900 + 7_900)
  })

  it('usa la tarifa de domingo con 48 horas de anticipación', () => {
    const c = cotizar({ ...base, fecha: '2026-12-13', patio: true })
    expect(c.ok && c.tarifa).toBe('domingo')
    expect(c.ok && c.totalCentavos).toBe(78_900 + 9_900)
  })

  it('no cotiza un domingo con menos de 48 horas', () => {
    const c = cotizar({ ...base, fecha: '2026-12-13', ahora: '2026-12-12T15:00:00.000Z' })
    expect(c).toEqual({ ok: false, motivo: 'domingo_sin_anticipacion' })
  })

  it('manda fuera de zona y dos niveles a cotización del equipo', () => {
    expect(cotizar({ ...base, zona: 11 })).toEqual({ ok: false, motivo: 'fuera_de_zona' })
    expect(cotizar({ ...base, municipioId: 'mixco' })).toEqual({ ok: false, motivo: 'fuera_de_zona' })
    expect(cotizar({ ...base, dosNiveles: true })).toEqual({ ok: false, motivo: 'dos_niveles' })
  })

  it('Cocina y baños no incluye cuartos', () => {
    const solo = cotizar({ ...base, paquete: 'cocina-banos', cuartos: 0, banos: 1 })
    expect(solo.ok && solo.totalCentavos).toBe(12_900)
    expect(cotizar({ ...base, paquete: 'cocina-banos', cuartos: 2, banos: 1 })).toEqual({
      ok: false,
      motivo: 'paquete_no_alcanza',
    })
  })

  it('reconoce las zonas cubiertas', () => {
    for (const z of [1, 4, 5, 10, 16]) expect(zonaCubierta('guatemala', z)).toBe(true)
    expect(zonaCubierta('guatemala', 2)).toBe(false)
    expect(zonaCubierta('guatemala', null)).toBe(false)
  })

  it('separa el IVA que ya viene dentro del precio', () => {
    expect(ivaIncluido(11_200)).toBe(1_200)
    expect(ivaIncluido(54_900)).toBe(5_882)
  })
})
