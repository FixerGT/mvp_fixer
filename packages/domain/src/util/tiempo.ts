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
