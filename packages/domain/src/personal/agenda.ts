import { TURNO_BASE_IDS, franjasQueOcupa, ordenDelTurno, type TurnoId } from '../catalogo/turnos'
import { sumarDias } from '../util/tiempo'
import { diaDeLaSemana, type Disponibilidad } from './disponibilidad'

/**
 * Agenda del personal: hoy y los próximos días, turno por turno, con sus servicios y lo que dice
 * su disponibilidad (días libres, días que no trabaja y pausa). Solo arma la vista: no decide
 * a quién se asigna.
 */

/** Por qué un día no se trabaja: un día libre puntual o un día de la semana sin turnos. */
export type MotivoDiaLibre = 'dia_libre' | 'no_trabaja'

export interface TurnoAgenda<T> {
  turno: TurnoId
  /** Ese turno está en su disponibilidad (sin contar la pausa). */
  trabaja: boolean
  servicios: T[]
}

export interface DiaAgenda<T> {
  fecha: string
  esHoy: boolean
  libre: MotivoDiaLibre | null
  turnos: TurnoAgenda<T>[]
}

export interface Agenda<T> {
  enPausa: boolean
  dias: DiaAgenda<T>[]
}

export function agendaDe<T extends { fecha: string; turno: TurnoId }>(
  d: Disponibilidad,
  servicios: readonly T[],
  hoy: string,
  dias: number,
): Agenda<T> {
  const lista: DiaAgenda<T>[] = []
  for (let i = 0; i < Math.max(1, dias); i++) {
    const fecha = sumarDias(hoy, i)
    const turnosDelDia = d.semana[diaDeLaSemana(fecha)]
    const libre: MotivoDiaLibre | null = d.diasLibres.includes(fecha)
      ? 'dia_libre'
      : turnosDelDia.length === 0
        ? 'no_trabaja'
        : null
    lista.push({
      fecha,
      esHoy: i === 0,
      libre,
      turnos: TURNO_BASE_IDS.map((turno) => ({
        turno,
        trabaja: libre == null && turnosDelDia.includes(turno),
        // Un servicio ya asignado se muestra aunque el turno ya no esté en su disponibilidad.
        servicios: servicios.filter((s) => s.fecha === fecha && franjasQueOcupa(s.turno).includes(turno)),
      })),
    })
  }
  return { enPausa: d.enPausa, dias: lista }
}

/** Lo que sigue: el primer servicio desde hoy, en orden de fecha y turno. */
export function siguienteServicio<T extends { fecha: string; turno: TurnoId }>(
  servicios: readonly T[],
  hoy: string,
): T | null {
  const orden = (t: TurnoId) => ordenDelTurno(t)
  return (
    servicios
      .filter((s) => s.fecha >= hoy)
      .slice()
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || orden(a.turno) - orden(b.turno))[0] ?? null
  )
}
