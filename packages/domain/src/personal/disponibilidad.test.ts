import { describe, expect, it } from 'vitest'
import {
  diaDeLaSemana,
  disponibilidadInputSchema,
  disponibilidadPorDefecto,
  disponibleParaServicio,
  normalizarDisponibilidad,
  trabajaEn,
} from './disponibilidad'

const AHORA = '2026-12-01T15:00:00.000Z'

describe('disponibilidad del personal', () => {
  it('calcula el día de la semana de una fecha de Guatemala', () => {
    expect(diaDeLaSemana('2026-12-06')).toBe(0) // domingo
    expect(diaDeLaSemana('2026-12-07')).toBe(1) // lunes
  })

  it('por defecto trabaja de lunes a sábado en los dos turnos y sus municipios', () => {
    const d = disponibilidadPorDefecto('p1', ['mixco'], AHORA)
    expect(trabajaEn(d, '2026-12-07', 'manana')).toBe(true)
    expect(trabajaEn(d, '2026-12-06', 'tarde')).toBe(false)
    expect(disponibleParaServicio(d, { fecha: '2026-12-07', turno: 'tarde', municipioId: 'mixco' })).toBe(true)
    expect(disponibleParaServicio(d, { fecha: '2026-12-07', turno: 'tarde', municipioId: 'guatemala' })).toBe(false)
  })

  it('en pausa o en un día libre no está disponible', () => {
    const base = disponibilidadPorDefecto('p1', ['mixco'], AHORA)
    expect(trabajaEn({ ...base, enPausa: true }, '2026-12-07', 'manana')).toBe(false)
    expect(trabajaEn({ ...base, diasLibres: ['2026-12-07'] }, '2026-12-07', 'manana')).toBe(false)
  })

  it('normaliza lo que envía la pantalla: sin repetidos y con los turnos en orden', () => {
    const input = disponibilidadInputSchema.parse({
      semana: { '1': ['tarde', 'manana'], '6': ['manana'] },
      municipios: ['mixco', 'mixco', 'guatemala'],
      diasLibres: ['2026-12-24', '2026-12-08', '2026-12-24'],
      enPausa: false,
    })
    const d = normalizarDisponibilidad('p1', input, AHORA)
    expect(d.semana[1]).toEqual(['manana', 'tarde'])
    expect(d.semana[2]).toEqual([])
    expect(d.semana[6]).toEqual(['manana'])
    expect(d.municipios).toEqual(['mixco', 'guatemala'])
    expect(d.diasLibres).toEqual(['2026-12-08', '2026-12-24'])
  })

  it('pide al menos un municipio', () => {
    const r = disponibilidadInputSchema.safeParse({ semana: {}, municipios: [], diasLibres: [], enPausa: false })
    expect(r.success).toBe(false)
  })
})
