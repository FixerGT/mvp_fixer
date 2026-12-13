import { describe, expect, it } from 'vitest'
import { finTurnoIso, inicioTurnoIso } from '../util/tiempo'
import { buscarChoque } from '../reglas/choques'
import { disponibilidadPorDefecto, trabajaEn } from '../personal/disponibilidad'
import type { Solicitud } from '../solicitud/tipos'
import {
  etiquetaTurno,
  franjasQueOcupa,
  horasDelTurno,
  ordenDelTurno,
  turnosSeSuperponen,
} from './turnos'

describe('turnos de la base de conocimiento', () => {
  it('mañana 8–12, tarde 13–17 y jornada 8–17', () => {
    expect(etiquetaTurno('manana')).toBe('Mañana · 08:00–12:00')
    expect(etiquetaTurno('tarde')).toBe('Tarde · 13:00–17:00')
    expect(etiquetaTurno('jornada')).toBe('Jornada completa · 08:00–17:00')
    expect([horasDelTurno('manana'), horasDelTurno('tarde'), horasDelTurno('jornada')]).toEqual([4, 4, 9])
  })

  it('convierte a UTC leyendo las horas de TURNOS', () => {
    expect(inicioTurnoIso('2026-12-09', 'tarde')).toBe('2026-12-09T19:00:00.000Z')
    expect(finTurnoIso('2026-12-09', 'tarde')).toBe('2026-12-09T23:00:00.000Z')
    expect(inicioTurnoIso('2026-12-09', 'jornada')).toBe('2026-12-09T14:00:00.000Z')
    expect(finTurnoIso('2026-12-09', 'jornada')).toBe('2026-12-09T23:00:00.000Z')
  })

  it('la jornada ocupa las dos franjas y choca con ambas', () => {
    expect(franjasQueOcupa('jornada')).toEqual(['manana', 'tarde'])
    expect(turnosSeSuperponen('jornada', 'manana')).toBe(true)
    expect(turnosSeSuperponen('tarde', 'jornada')).toBe(true)
    expect(turnosSeSuperponen('manana', 'tarde')).toBe(false)
    expect(turnosSeSuperponen('manana', 'manana')).toBe(true)
  })

  it('ordena mañana, jornada y tarde', () => {
    expect(['tarde', 'jornada', 'manana'].sort((a, b) => ordenDelTurno(a as never) - ordenDelTurno(b as never))).toEqual([
      'manana',
      'jornada',
      'tarde',
    ])
  })

  it('un proveedor con una jornada no puede tomar mañana ese día', () => {
    const jornada = { id: 's1', proveedorId: 'p1', estado: 'asignada', fecha: '2026-12-09', turno: 'jornada' } as Solicitud
    expect(buscarChoque('p1', '2026-12-09', 'manana', [jornada])?.id).toBe('s1')
    expect(buscarChoque('p1', '2026-12-10', 'manana', [jornada])).toBeNull()
    expect(buscarChoque('p2', '2026-12-09', 'manana', [jornada])).toBeNull()
  })

  it('para una jornada la persona debe trabajar mañana y tarde', () => {
    const d = disponibilidadPorDefecto('p1', ['guatemala'], '')
    expect(trabajaEn(d, '2026-12-09', 'jornada')).toBe(true)
    const soloManana = { ...d, semana: { ...d.semana, 3: ['manana' as const] } }
    expect(trabajaEn(soloManana, '2026-12-09', 'jornada')).toBe(false)
    expect(trabajaEn(soloManana, '2026-12-09', 'manana')).toBe(true)
  })
})
