import type { Actor } from '@fixer/domain'

/**
 * Avisos de cambio para las conexiones de eventos (SSE, `/v1/eventos`). No llevan datos: solo
 * a quién le toca volver a leer. Cada conexión filtra por la sesión que la abrió.
 *
 * Este difusor vive en la memoria del proceso: sirve para un servicio Node (VPS, contenedor) con
 * una sola instancia. Con varias instancias o en funciones serverless, cada una solo ve sus propios
 * cambios: ahí las pantallas se apoyan en las consultas periódicas (ver README, «Tiempo real»).
 * Para escalar, este mismo contrato se puede cumplir con `LISTEN/NOTIFY` de Postgres.
 */

export type TipoCambio = 'solicitud' | 'chat' | 'en_camino' | 'postulacion' | 'catalogo'

export interface Cambio {
  tipo: TipoCambio
  /** Cliente dueño del servicio, si aplica. */
  clienteId?: string | null
  /** Personal que debe enterarse (la persona asignada y, si se reasignó, la anterior). */
  proveedorIds?: (string | null | undefined)[]
  /** Solo nuestro equipo (postulaciones, catálogo). El equipo recibe todo de todos modos. */
  soloEquipo?: boolean
}

export interface Difusor {
  publicar(c: Cambio): void
  escuchar(cb: (c: Cambio) => void): () => void
}

export function difusorEnMemoria(): Difusor {
  const escuchas = new Set<(c: Cambio) => void>()
  return {
    publicar(c) {
      for (const cb of escuchas) {
        try {
          cb(c)
        } catch {
          /* una conexión rota no detiene a las demás */
        }
      }
    },
    escuchar(cb) {
      escuchas.add(cb)
      return () => escuchas.delete(cb)
    },
  }
}

/** Un cambio en una solicitud: le toca al cliente, a la persona asignada y a la anterior. */
export function cambioDeSolicitud(
  s: { clienteId: string; proveedorId: string | null },
  tipo: TipoCambio = 'solicitud',
  antes?: { proveedorId: string | null } | null,
): Cambio {
  return { tipo, clienteId: s.clienteId, proveedorIds: [s.proveedorId, antes?.proveedorId] }
}

/** ¿Este cambio le toca a esta sesión? */
export function leToca(actor: Pick<Actor, 'tipo' | 'id'>, c: Cambio): boolean {
  if (actor.tipo === 'agente' || actor.tipo === 'admin') return true
  if (c.soloEquipo) return false
  if (actor.tipo === 'cliente') return c.clienteId === actor.id
  if (actor.tipo === 'proveedor') return (c.proveedorIds ?? []).includes(actor.id)
  return false
}
