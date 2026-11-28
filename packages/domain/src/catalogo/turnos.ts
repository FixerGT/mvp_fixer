/** Dos turnos de servicio, en hora de Guatemala (America/Guatemala, UTC-6, sin horario de verano). */
export const TURNOS = [
  { id: 'manana', nombre: 'Mañana', inicio: '08:00', fin: '12:00' },
  { id: 'tarde', nombre: 'Tarde', inicio: '12:00', fin: '17:00' },
] as const

export type TurnoId = (typeof TURNOS)[number]['id']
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
