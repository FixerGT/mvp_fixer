import type { Hogar, Solicitud } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { agruparPorCasa, filtrarHistorial } from './historial'

const s = (id: string, hogarId: string, estado: Solicitud['estado'], fecha: string) =>
  ({ id, hogarId, estado, fecha, creadaEn: `${fecha}T00:00:00.000Z` }) as Solicitud
const h = (id: string, alias: string) => ({ id, alias }) as Hogar

const lista = [
  s('1', 'casa', 'cerrada', '2026-11-10'),
  s('2', 'apto', 'cancelada', '2026-11-20'),
  s('3', 'casa', 'asignada', '2026-12-05'),
  s('4', 'vieja', 'cerrada', '2026-10-01'),
]

describe('historial', () => {
  it('filtra por casa y por cómo terminó, del más reciente al más viejo', () => {
    expect(filtrarHistorial(lista, { hogarId: 'todas', estado: 'todos' }).map((x) => x.id)).toEqual(['3', '2', '1', '4'])
    expect(filtrarHistorial(lista, { hogarId: 'casa', estado: 'todos' }).map((x) => x.id)).toEqual(['3', '1'])
    expect(filtrarHistorial(lista, { hogarId: 'todas', estado: 'terminados' }).map((x) => x.id)).toEqual(['1', '4'])
    expect(filtrarHistorial(lista, { hogarId: 'todas', estado: 'cancelados' }).map((x) => x.id)).toEqual(['2'])
  })

  it('agrupa por casa en el orden guardado; las de casas archivadas al final', () => {
    const grupos = agruparPorCasa(filtrarHistorial(lista, { hogarId: 'todas', estado: 'todos' }), [h('casa', 'Casa'), h('apto', 'Apto de mamá')])
    expect(grupos.map((g) => [g.nombre, g.solicitudes.map((x) => x.id)])).toEqual([
      ['Casa', ['3', '1']],
      ['Apto de mamá', ['2']],
      ['Otras casas', ['4']],
    ])
  })
})
