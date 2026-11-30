import type { TurnoId } from '../catalogo/turnos'

/**
 * Hora de Guatemala. Todo se guarda en UTC (ISO 8601) y se muestra en America/Guatemala.
 * Las fechas de servicio se manejan como 'YYYY-MM-DD' en hora local de Guatemala.
 */
export const ZONA_HORARIA = 'America/Guatemala'
export const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/

const fechaHora = new Intl.DateTimeFormat('es-GT', {
  timeZone: ZONA_HORARIA,
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

const fechaLarga = new Intl.DateTimeFormat('es-GT', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const fechaISO = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** ISO UTC → "28 nov, 2:05 p. m." en hora de Guatemala. */
export function formatoFechaHora(iso: string): string {
  return fechaHora.format(new Date(iso))
}

const horaCorta = new Intl.DateTimeFormat('es-GT', {
  timeZone: ZONA_HORARIA,
  hour: 'numeric',
  minute: '2-digit',
})

/** ISO UTC → "9:05 a. m." en hora de Guatemala (no la del teléfono). */
export function formatoHora(iso: string): string {
  return horaCorta.format(new Date(iso))
}

/** '2026-12-03' → "jueves, 3 de diciembre". */
export function formatoFechaServicio(fecha: string): string {
  return fechaLarga.format(new Date(`${fecha}T00:00:00Z`))
}

/** Fecha de hoy en Guatemala como 'YYYY-MM-DD'. */
export function hoyEnGuatemala(ahora: Date = new Date()): string {
  return fechaISO.format(ahora)
}

/** Suma días a una fecha 'YYYY-MM-DD'. */
export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

/** Medianoche del día anterior al servicio, en hora de Guatemala (ISO UTC). */
export function inicioDelDiaAnterior(fechaServicio: string): string {
  const diaAnterior = sumarDias(fechaServicio, -1)
  return `${diaAnterior}T06:00:00.000Z`
}

/** Suma horas a un instante ISO. */
export function sumarHoras(iso: string, horas: number): string {
  const t = new Date(iso).getTime() + horas * 3_600_000
  return new Date(t).toISOString()
}

/** Fin del turno en ISO UTC (hora de Guatemala). */
export function finTurnoIso(fecha: string, turno: TurnoId): string {
  const horaGt = turno === 'manana' ? 12 : 17
  return `${fecha}T${String(horaGt + 6).padStart(2, '0')}:00:00.000Z`
}

/** true si la fecha del servicio es hoy en Guatemala y el turno aún no termina. */
export function turnoVigente(fecha: string, turno: TurnoId, ahora: string): boolean {
  const hoy = hoyEnGuatemala(new Date(ahora))
  if (fecha !== hoy) return false
  return ahora <= finTurnoIso(fecha, turno)
}
