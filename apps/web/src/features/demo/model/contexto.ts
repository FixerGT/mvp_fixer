import type { Actor, Solicitud } from '@fixer/domain'
import type { ContextoGuion } from './guion'

/** Personas y servicio de los datos de ejemplo que usa el recorrido. */
export const CLIENTA_DEMO = {
  id: 'c-gabriela',
  nombre: 'Gabriela Castillo',
  telefono: '41230011',
} as const
export const CODIGO_VISITA_HOY = 'FX-0011'
export const ROSA: Actor = { tipo: 'personal', id: 'p-rosa', nombre: 'Rosa Méndez' }
export const EQUIPO_DEMO: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }

/** La visita de hoy de Rosa a la casa de la mamá de Gabriela. */
export function visitaDeHoy(solicitudes: readonly Solicitud[]): Solicitud | null {
  return solicitudes.find((s) => s.codigo === CODIGO_VISITA_HOY) ?? null
}

/**
 * La solicitud que Gabriela pide durante el recorrido: la más reciente de ella,
 * creada después de los datos de ejemplo (la visita de hoy es la última de esos datos).
 */
export function solicitudNueva(solicitudes: readonly Solicitud[]): Solicitud | null {
  const hoy = visitaDeHoy(solicitudes)
  if (!hoy) return null
  return (
    solicitudes
      .filter(
        (s) => s.clienteId === CLIENTA_DEMO.id && s.id !== hoy.id && s.creadaEn > hoy.creadaEn,
      )
      .sort((a, b) => b.creadaEn.localeCompare(a.creadaEn))[0] ?? null
  )
}

export function contextoGuion(solicitudes: readonly Solicitud[]): ContextoGuion {
  const ref = (s: Solicitud | null) => (s ? { id: s.id, token: s.token } : null)
  return { nueva: ref(solicitudNueva(solicitudes)), hoy: ref(visitaDeHoy(solicitudes)) }
}

/**
 * ¿Los datos son de otro día? Los datos de ejemplo ponen la visita de Rosa el día
 * en que se crearon; si ya pasó, el QR y el PIN no sirven y conviene empezar de nuevo.
 * `hoy` es la fecha de Guatemala ('YYYY-MM-DD').
 */
export function datosDeOtroDia(solicitudes: readonly Solicitud[], hoy: string): boolean {
  const visita = visitaDeHoy(solicitudes)
  return !visita || visita.fecha !== hoy
}
