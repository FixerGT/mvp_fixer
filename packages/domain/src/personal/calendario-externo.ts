import { turno, type TurnoId } from '../catalogo/turnos'

/**
 * Enlace de una vía hacia Google Calendar y texto ICS.
 * La calle (`lugar`) solo se incluye si quien arma el evento ya puede verla.
 * Firmar el enlace de suscripción es cosa del servidor: aquí no hay secreto.
 */

const ZONA = 'America/Guatemala'

export interface DatosEventoCalendario {
  id: string
  titulo: string
  /** Fecha del servicio, `YYYY-MM-DD`. */
  fecha: string
  turno: TurnoId
  /** Calle. Se omite cuando la regla de la casa todavía no la muestra. */
  lugar?: string
  detalle?: string
}

function horaCompacta(hhmm: string): string {
  return `${hhmm.replace(':', '')}00`
}

function diaCompacto(fecha: string): string {
  return fecha.replaceAll('-', '')
}

/** URL de “añadir a Google Calendar” para un solo servicio. */
export function enlaceGoogleCalendar(e: DatosEventoCalendario): string {
  const t = turno(e.turno)
  const dia = diaCompacto(e.fecha)
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.titulo,
    dates: `${dia}T${horaCompacta(t.inicio)}/${dia}T${horaCompacta(t.fin)}`,
    ctz: ZONA,
  })
  if (e.detalle) params.set('details', e.detalle)
  if (e.lugar) params.set('location', e.lugar)
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

function escaparIcs(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\r\n|\n|\r/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
}

/** Calendario ICS con los eventos que esa persona ya puede ver. */
export function textoIcs(eventos: readonly DatosEventoCalendario[], nombre = 'Fixer'): string {
  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Fixer//Agenda//ES',
    `X-WR-CALNAME:${escaparIcs(nombre)}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]
  for (const e of eventos) {
    const t = turno(e.turno)
    const dia = diaCompacto(e.fecha)
    lineas.push(
      'BEGIN:VEVENT',
      `UID:${escaparIcs(e.id)}@fixer`,
      `SUMMARY:${escaparIcs(e.titulo)}`,
      `DTSTART;TZID=${ZONA}:${dia}T${horaCompacta(t.inicio)}`,
      `DTEND;TZID=${ZONA}:${dia}T${horaCompacta(t.fin)}`,
    )
    if (e.detalle) lineas.push(`DESCRIPTION:${escaparIcs(e.detalle)}`)
    if (e.lugar) lineas.push(`LOCATION:${escaparIcs(e.lugar)}`)
    lineas.push('END:VEVENT')
  }
  lineas.push('END:VCALENDAR')
  return `${lineas.join('\r\n')}\r\n`
}
