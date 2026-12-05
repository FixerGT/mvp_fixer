import { describe, expect, it } from 'vitest'
import type { TurnoId } from '../catalogo/turnos'
import { agendaDe, siguienteServicio } from './agenda'
import { disponibilidadPorDefecto } from './disponibilidad'

const AHORA = '2026-12-02T16:00:00.000Z'
const s = (id: string, fecha: string, turno: TurnoId) => ({ id, fecha, turno })

describe('agenda del personal', () => {
  it('arma hoy y los próximos días con sus turnos y servicios', () => {
    const d = disponibilidadPorDefecto('p1', ['mixco'], AHORA)
    // Miércoles 2 dic: 7 días llegan hasta el martes 8.
    const a = agendaDe(d, [s('1', '2026-12-02', 'tarde'), s('2', '2026-12-04', 'manana'), s('3', '2026-12-20', 'manana')], '2026-12-02', 7)
    expect(a.enPausa).toBe(false)
    expect(a.dias.map((x) => x.fecha)).toEqual([
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
    ])
    expect(a.dias[0]!.esHoy).toBe(true)
    expect(a.dias[0]!.turnos.map((t) => [t.turno, t.trabaja, t.servicios.map((x) => x.id)])).toEqual([
      ['manana', true, []],
      ['tarde', true, ['1']],
    ])
    expect(a.dias[2]!.turnos[0]!.servicios.map((x) => x.id)).toEqual(['2'])
    // El domingo no trabaja (por defecto).
    expect(a.dias[4]!.libre).toBe('no_trabaja')
    expect(a.dias[4]!.turnos.every((t) => !t.trabaja)).toBe(true)
  })

  it('marca los días libres, los turnos que no trabaja y la pausa', () => {
    const base = disponibilidadPorDefecto('p1', ['mixco'], AHORA)
    const d = { ...base, enPausa: true, diasLibres: ['2026-12-03'], semana: { ...base.semana, 5: ['manana' as const] } }
    const a = agendaDe(d, [s('1', '2026-12-03', 'manana')], '2026-12-02', 4)
    expect(a.enPausa).toBe(true)
    expect(a.dias[1]!.libre).toBe('dia_libre')
    // Un servicio ya asignado en un día libre se sigue viendo.
    expect(a.dias[1]!.turnos[0]!.servicios).toHaveLength(1)
    expect(a.dias[2]!.turnos.map((t) => t.trabaja)).toEqual([true, false]) // viernes solo mañana
  })

  it('lo que sigue es el primer servicio desde hoy por fecha y turno', () => {
    const lista = [s('a', '2026-12-03', 'manana'), s('b', '2026-12-02', 'tarde'), s('c', '2026-12-01', 'manana'), s('d', '2026-12-02', 'manana')]
    expect(siguienteServicio(lista, '2026-12-02')?.id).toBe('d')
    expect(siguienteServicio([], '2026-12-02')).toBeNull()
  })
})
