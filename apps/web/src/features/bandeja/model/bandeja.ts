import { ESTADOS, sumarDias, type Estado, type Solicitud } from '@fixer/domain'

export type Filtro = 'activas' | 'todas' | Estado

export type FiltroFecha = 'cualquiera' | 'hoy' | '7d' | '30d'

export const FILTROS_FECHA: readonly FiltroFecha[] = ['cualquiera', 'hoy', '7d', '30d']

export const ETIQUETA_FECHA: Record<FiltroFecha, string> = {
  cualquiera: 'Todas las fechas',
  hoy: 'Hoy',
  '7d': '7 días',
  '30d': '30 días',
}

export const ESTADOS_ACTIVOS: readonly Estado[] = ESTADOS.filter(
  (e) => e !== 'cerrada' && e !== 'cancelada',
)

/** Estados en los que la solicitud espera algo del equipo (o un seguimiento al cliente). */
const ESPERAN_AL_EQUIPO: readonly Estado[] = [
  'solicitada',
  'cotizada',
  'confirmada',
  'finalizada',
  'en_disputa',
]

/**
 * Llegada marcada con poca confianza, o confirmación en persona bloqueada por intentos
 * fallidos: conviene revisar antes de que cierre.
 */
export function requiereAtencionVerificacion(s: Solicitud): boolean {
  if (s.estado === 'asignada' && s.verificacion?.bloqueada) return true
  const l = s.verificacion?.llegada
  if (!l || l.confianza !== 'baja') return false
  return s.estado !== 'cerrada' && s.estado !== 'cancelada'
}

export const FILTROS: readonly Filtro[] = ['activas', 'todas', ...ESTADOS]

export function cumpleFiltro(s: Solicitud, f: Filtro): boolean {
  if (f === 'todas') return true
  if (f === 'activas') return ESTADOS_ACTIVOS.includes(s.estado)
  return s.estado === f
}

export function cumpleFiltroFecha(s: Solicitud, f: FiltroFecha, hoy: string): boolean {
  if (f === 'cualquiera') return true
  if (f === 'hoy') return s.fecha === hoy
  if (f === '7d') return s.fecha >= sumarDias(hoy, -7) && s.fecha <= sumarDias(hoy, 7)
  if (f === '30d') return s.fecha >= sumarDias(hoy, -30) && s.fecha <= sumarDias(hoy, 30)
  return true
}

export function contarPorFiltro(solicitudes: readonly Solicitud[]): Record<Filtro, number> {
  const conteo = Object.fromEntries(FILTROS.map((f) => [f, 0])) as Record<Filtro, number>
  for (const s of solicitudes) for (const f of FILTROS) if (cumpleFiltro(s, f)) conteo[f]++
  return conteo
}

/** Si buscan un teléfono con espacios o guiones ("5555 0000"), se busca solo con los dígitos. */
export function normalizarBusqueda(texto: string): string {
  const t = texto.trim()
  return /^[\d\s-]+$/.test(t) ? t.replace(/\D/g, '') : t
}

/** "hace 5 min", "hace 3 h", "hace 2 días". */
export function haceCuanto(desdeIso: string, ahora: Date): string {
  const min = Math.max(0, Math.floor((ahora.getTime() - Date.parse(desdeIso)) / 60_000))
  if (min < 1) return 'hace un momento'
  if (min < 60) return `hace ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.floor(h / 24)
  return d === 1 ? 'hace 1 día' : `hace ${d} días`
}

export type NivelEspera = 'normal' | 'atencion' | 'urgente'

/**
 * Qué tan urgente es moverla: solo cuenta si espera algo del equipo.
 * 4 h sin cambios llama la atención; 24 h ya es urgente.
 */
export function nivelEspera(s: Solicitud, ahora: Date): NivelEspera {
  if (requiereAtencionVerificacion(s)) return 'atencion'
  if (!ESPERAN_AL_EQUIPO.includes(s.estado)) return 'normal'
  const horas = (ahora.getTime() - Date.parse(s.actualizadaEn)) / 3_600_000
  if (horas >= 24) return 'urgente'
  if (horas >= 4) return 'atencion'
  return 'normal'
}

const fechaCortaFmt = new Intl.DateTimeFormat('es-GT', {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

/** '2026-12-03' → "jue, 3 dic" (la fecha de servicio ya está en hora de Guatemala). */
export function fechaCorta(fecha: string): string {
  return fechaCortaFmt.format(new Date(`${fecha}T00:00:00Z`)).replace(/\./g, '')
}
