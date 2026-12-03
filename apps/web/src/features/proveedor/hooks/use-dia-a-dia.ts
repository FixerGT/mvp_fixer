'use client'

import type { Actor } from '@fixer/domain'
import { useEffect, useState } from 'react'
import { useConsulta } from '@/shared/lib/repositorio'

/**
 * Lecturas del día a día del personal: disponibilidad, agenda, ganancias y calificaciones de la
 * persona con sesión (`useActorPersonal`). Devuelven `undefined` mientras cargan, `null` sin
 * sesión y el `ResultadoRepo` al terminar.
 */

const id = (a: Actor | null) => a?.id ?? 'sin-sesion'

export function useDisponibilidad(actor: Actor | null) {
  return useConsulta(`disponibilidad:${id(actor)}`, (r) =>
    actor ? r.obtenerDisponibilidad(actor.id, actor) : Promise.resolve(null),
  )
}

export function useAgenda(actor: Actor | null) {
  return useConsulta(`agenda-personal:${id(actor)}`, (r) =>
    actor ? r.agendaPersonal(actor.id, actor) : Promise.resolve(null),
  )
}

export function useGanancias(actor: Actor | null) {
  return useConsulta(`ganancias:${id(actor)}`, (r) =>
    actor ? r.gananciasPersonal(actor.id, actor) : Promise.resolve(null),
  )
}

export function useCalificaciones(actor: Actor | null) {
  return useConsulta(`calificaciones-personal:${id(actor)}`, (r) =>
    actor ? r.calificacionesPersonal(actor.id, actor) : Promise.resolve(null),
  )
}

/** La hora del teléfono, al día cada `cadaMs` (para las cuentas regresivas). */
export function useAhora(cadaMs = 30_000): Date {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), cadaMs)
    return () => clearInterval(t)
  }, [cadaMs])
  return ahora
}
