import type { Solicitud } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import {
  contarPorFiltro,
  cumpleFiltro,
  fechaCorta,
  haceCuanto,
  nivelEspera,
  normalizarBusqueda,
  requiereAtencionVerificacion,
} from './bandeja'

const ahora = new Date('2026-11-28T18:00:00Z')
const hace = (h: number) => new Date(ahora.getTime() - h * 3_600_000).toISOString()
const sol = (estado: Solicitud['estado'], horas = 0) =>
  ({ estado, actualizadaEn: hace(horas), creadaEn: hace(horas) }) as Solicitud

describe('bandeja', () => {
  it('dice hace cuánto en palabras cortas', () => {
    expect(haceCuanto(hace(0), ahora)).toBe('hace un momento')
    expect(haceCuanto(hace(0.5), ahora)).toBe('hace 30 min')
    expect(haceCuanto(hace(3), ahora)).toBe('hace 3 h')
    expect(haceCuanto(hace(24), ahora)).toBe('hace 1 día')
    expect(haceCuanto(hace(24 * 8), ahora)).toBe('hace 8 días')
  })

  it('resalta solo lo que espera al equipo', () => {
    expect(nivelEspera(sol('solicitada', 1), ahora)).toBe('normal')
    expect(nivelEspera(sol('solicitada', 6), ahora)).toBe('atencion')
    expect(nivelEspera(sol('finalizada', 30), ahora)).toBe('urgente')
    expect(nivelEspera(sol('asignada', 30), ahora)).toBe('normal')
    expect(nivelEspera(sol('cerrada', 300), ahora)).toBe('normal')
  })

  it('cuenta por estado, activas y todas', () => {
    const lista = [sol('solicitada'), sol('cotizada'), sol('cerrada'), sol('cancelada')]
    const c = contarPorFiltro(lista)
    expect(c.todas).toBe(4)
    expect(c.activas).toBe(2)
    expect(c.solicitada).toBe(1)
    expect(c.en_curso).toBe(0)
    expect(cumpleFiltro(sol('cancelada'), 'activas')).toBe(false)
  })

  it('busca teléfonos sin espacios', () => {
    expect(normalizarBusqueda(' 4123 0011 ')).toBe('41230011')
    expect(normalizarBusqueda('FX-0008')).toBe('FX-0008')
    expect(normalizarBusqueda('zona 10')).toBe('zona 10')
  })

  it('formatea la fecha de servicio corta', () => {
    expect(fechaCorta('2026-12-03')).toMatch(/3 dic/)
  })

  it('marca atención cuando la llegada tiene baja confianza', () => {
    const s = {
      ...sol('en_curso', 1),
      verificacion: { llegada: { confianza: 'baja' } },
    } as Solicitud
    expect(requiereAtencionVerificacion(s)).toBe(true)
    expect(nivelEspera(s, ahora)).toBe('atencion')
  })
})
