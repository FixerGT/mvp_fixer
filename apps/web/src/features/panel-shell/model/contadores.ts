import { comprobanteActual, type Estado, type Postulacion, type Solicitud } from '@fixer/domain'

/** La solicitud espera algo concreto del equipo (cotizar, revisar pago, etc.). */
export function solicitudRequiereAccion(s: Solicitud): boolean {
  if (s.estado === 'solicitada') return true
  if (s.estado === 'en_disputa') return true
  const c = comprobanteActual(s)
  if (c?.estado === 'en_revision') return true
  if (s.estado === 'finalizada') return true
  return false
}

export function contarReclamos(solicitudes: readonly Solicitud[]): number {
  return solicitudes.filter((s) => s.estado === 'en_disputa').length
}

export function contarSolicitudesRequierenAccion(solicitudes: readonly Solicitud[]): number {
  return solicitudes.filter(solicitudRequiereAccion).length
}

export function contarPostulacionesNuevas(postulaciones: readonly Postulacion[]): number {
  return postulaciones.filter((p) => p.etapa === 'nueva').length
}

export function contarPorEtapaPostulacion(
  postulaciones: readonly Postulacion[],
): Record<Postulacion['etapa'], number> {
  return {
    nueva: postulaciones.filter((p) => p.etapa === 'nueva').length,
    en_revision: postulaciones.filter((p) => p.etapa === 'en_revision').length,
    entrevista: postulaciones.filter((p) => p.etapa === 'entrevista').length,
    aprobada: postulaciones.filter((p) => p.etapa === 'aprobada').length,
    rechazada: postulaciones.filter((p) => p.etapa === 'rechazada').length,
  }
}

/** Servicios asignados o en curso con fecha de hoy. */
export function contarServiciosHoy(solicitudes: readonly Solicitud[], hoy: string): number {
  return solicitudes.filter(
    (s) => s.fecha === hoy && (s.estado === 'asignada' || s.estado === 'en_curso'),
  ).length
}

export function contarSinCotizar(solicitudes: readonly Solicitud[]): number {
  return solicitudes.filter((s) => s.estado === 'solicitada').length
}

export function contarComprobantesEnRevision(solicitudes: readonly Solicitud[]): number {
  return solicitudes.filter((s) => comprobanteActual(s)?.estado === 'en_revision').length
}

export interface ContadoresNavegacion {
  solicitudes: number
  postulaciones: number
  agenda: number
}

export function contadoresNavegacion(
  solicitudes: readonly Solicitud[],
  postulaciones: readonly Postulacion[],
  hoy: string,
): ContadoresNavegacion {
  return {
    solicitudes: contarSolicitudesRequierenAccion(solicitudes),
    postulaciones: contarPostulacionesNuevas(postulaciones),
    agenda: contarServiciosHoy(solicitudes, hoy),
  }
}

const ESTADOS_EN_BANDEJA: readonly Estado[] = [
  'solicitada',
  'cotizada',
  'confirmada',
  'asignada',
  'en_curso',
  'finalizada',
]

/** Etiqueta corta para la insignia del ítem de menú (0 = no mostrar). */
export function insigniaNav(
  href: string,
  contadores: ContadoresNavegacion,
): number {
  if (href === '/panel') return contadores.solicitudes
  if (href === '/panel/postulaciones') return contadores.postulaciones
  if (href === '/panel/equipo') return contadores.agenda
  return 0
}

export function solicitudesActivasEnBandeja(solicitudes: readonly Solicitud[]): number {
  return solicitudes.filter((s) => ESTADOS_EN_BANDEJA.includes(s.estado)).length
}