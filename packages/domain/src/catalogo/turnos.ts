/**
 * Turnos de servicio, en hora de Guatemala (America/Guatemala, UTC-6, sin horario de verano).
 *
 * Hay dos franjas de trabajo (`manana` y `tarde`) y la `jornada`, que es el día completo y las
 * ocupa a las dos. La disponibilidad del personal y los calendarios se arman por franja; un
 * servicio puede ser de franja o de jornada (`franjasQueOcupa`).
 */
export const TURNOS_BASE = [
  { id: 'manana', nombre: 'Mañana', inicio: '08:00', fin: '12:00' },
  { id: 'tarde', nombre: 'Tarde', inicio: '13:00', fin: '17:00' },
] as const

export const JORNADA = { id: 'jornada', nombre: 'Jornada completa', inicio: '08:00', fin: '17:00' } as const

export const TURNOS = [...TURNOS_BASE, JORNADA] as const

export type TurnoBaseId = (typeof TURNOS_BASE)[number]['id']
export type TurnoId = (typeof TURNOS)[number]['id']

export const TURNO_BASE_IDS = TURNOS_BASE.map((t) => t.id) as [TurnoBaseId, ...TurnoBaseId[]]
export const TURNO_IDS = TURNOS.map((t) => t.id) as [TurnoId, ...TurnoId[]]

export function turno(id: TurnoId) {
  const t = TURNOS.find((x) => x.id === id)
  if (!t) throw new Error(`Turno desconocido: ${id}`)
  return t
}

export function etiquetaTurno(id: TurnoId): string {
  const t = turno(id)
  return `${t.nombre} · ${t.inicio}–${t.fin}`
}

/** Horas de pared de un turno: 4 (mañana y tarde) o 9 (jornada, con la hora del almuerzo). */
export function horasDelTurno(id: TurnoId): number {
  const t = turno(id)
  return Number(t.fin.slice(0, 2)) - Number(t.inicio.slice(0, 2))
}

/** Franjas de disponibilidad que ocupa un turno: la jornada ocupa mañana y tarde. */
export function franjasQueOcupa(id: TurnoId): readonly TurnoBaseId[] {
  return id === 'jornada' ? TURNO_BASE_IDS : [id]
}

/** ¿Dos turnos del mismo día se pisan? La jornada choca con los dos. */
export function turnosSeSuperponen(a: TurnoId, b: TurnoId): boolean {
  const fb = franjasQueOcupa(b)
  return franjasQueOcupa(a).some((f) => fb.includes(f))
}

const ORDEN_DEL_DIA: Record<TurnoId, number> = { manana: 0, jornada: 1, tarde: 2 }

/** Orden dentro del día: mañana, jornada (empieza igual que la mañana) y tarde. */
export function ordenDelTurno(id: TurnoId): number {
  return ORDEN_DEL_DIA[id]
}
