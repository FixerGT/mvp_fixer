import { turno as datosTurno, type TurnoId } from '../catalogo/turnos'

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

/** Hora de pared 'HH:MM' de Guatemala → ISO UTC (UTC−6, sin horario de verano). */
function isoDesdeHoraGt(fecha: string, hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(Date.parse(`${fecha}T00:00:00.000Z`) + ((h ?? 0) + 6) * 3_600_000 + (m ?? 0) * 60_000).toISOString()
}

/** Fin del turno en ISO UTC (hora de Guatemala). Las horas salen de `TURNOS`. */
export function finTurnoIso(fecha: string, turno: TurnoId): string {
  return isoDesdeHoraGt(fecha, datosTurno(turno).fin)
}

/** Inicio del turno en ISO UTC (hora de Guatemala, UTC−6 sin horario de verano). */
export function inicioTurnoIso(fecha: string, turno: TurnoId): string {
  return isoDesdeHoraGt(fecha, datosTurno(turno).inicio)
}

const diaSemanaCorto = new Intl.DateTimeFormat('es-GT', {
  timeZone: ZONA_HORARIA,
  weekday: 'long',
  day: 'numeric',
  month: 'short',
})

/**
 * Un momento dicho como lo diría una persona, en hora de Guatemala:
 * "hoy 8:00 a. m.", "mañana 8:00 a. m." o "lunes, 30 nov, 8:00 a. m.".
 */
export function formatoMomento(iso: string, ahora: string): string {
  const dia = hoyEnGuatemala(new Date(iso))
  const hoy = hoyEnGuatemala(new Date(ahora))
  const hora = formatoHora(iso)
  if (dia === hoy) return `hoy ${hora}`
  if (dia === sumarDias(hoy, 1)) return `mañana ${hora}`
  return `${diaSemanaCorto.format(new Date(iso))}, ${hora}`
}

/** '2026-11-30' dicho desde hoy: "hoy", "mañana" o "el lunes 30 de noviembre". */
export function formatoDiaServicio(fecha: string, ahora: string): string {
  const hoy = hoyEnGuatemala(new Date(ahora))
  if (fecha === hoy) return 'hoy'
  if (fecha === sumarDias(hoy, 1)) return 'mañana'
  return `el ${formatoFechaServicio(fecha).replace(',', '')}`
}

/** true si la fecha del servicio es hoy en Guatemala y el turno aún no termina. */
export function turnoVigente(fecha: string, turno: TurnoId, ahora: string): boolean {
  const hoy = hoyEnGuatemala(new Date(ahora))
  if (fecha !== hoy) return false
  return ahora <= finTurnoIso(fecha, turno)
}
