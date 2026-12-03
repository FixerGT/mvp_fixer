import {
  avisosDelCliente,
  avisosDelPersonal,
  calificacionDe,
  type Actor,
  type AvisoCliente,
  type CalificacionProveedor,
} from '@fixer/domain'
import type { EstadoDemo } from './mock-repository'

/**
 * Piezas del mock para el autoservicio del cliente: avisos (salen de la bitácora; aquí solo se
 * guarda qué leyó cada quien) y la calificación del personal. Funciones puras sobre el estado.
 */

/** Ids leídos que se guardan por cuenta. Los más viejos se olvidan (ya no están en la lista). */
const MAX_LEIDOS = 300

function clave(actor: Actor): string | null {
  if (actor.tipo === 'cliente') return `cliente:${actor.id}`
  if (actor.tipo === 'proveedor') return `proveedor:${actor.id}`
  return null
}

export function avisosEn(e: EstadoDemo, actor: Actor, ahora: string): AvisoCliente[] {
  const k = clave(actor)
  if (!k) return []
  const leidos = new Set(e.avisosLeidos?.[k] ?? [])
  if (actor.tipo === 'cliente') {
    const nombre = (id: string) => e.proveedores.find((p) => p.id === id)?.nombre ?? null
    return avisosDelCliente(actor.id, e.solicitudes, e.bitacora, nombre, leidos, ahora)
  }
  return avisosDelPersonal(actor.id, e.solicitudes, e.bitacora, leidos, ahora)
}

/** Estado con los avisos marcados, o null si no cambió nada. */
export function marcarAvisosLeidosEn(
  e: EstadoDemo,
  ids: readonly string[] | 'todos',
  actor: Actor,
  ahora: string,
): EstadoDemo | null {
  const k = clave(actor)
  if (!k) return null
  const propios = new Set(avisosEn(e, actor, ahora).map((a) => a.id))
  const pedidos = ids === 'todos' ? [...propios] : ids.filter((id) => propios.has(id))
  const previos = e.avisosLeidos?.[k] ?? []
  const nuevos = pedidos.filter((id) => !previos.includes(id))
  if (nuevos.length === 0) return null
  return {
    ...e,
    avisosLeidos: { ...(e.avisosLeidos ?? {}), [k]: [...previos, ...nuevos].slice(-MAX_LEIDOS) },
  }
}

export function calificacionEn(e: EstadoDemo, proveedorId: string): CalificacionProveedor {
  return calificacionDe(proveedorId, e.solicitudes)
}
