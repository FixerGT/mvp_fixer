'use client'

import { avisosSinLeer, type Actor, type AvisoCliente } from '@fixer/domain'
import { useCallback } from 'react'
import { avisarFallo, repositorio, useConsulta } from '@/shared/lib/repositorio'

/**
 * Avisos de la cuenta (cliente o personal) y cuántos faltan por leer. Se actualizan solos
 * cuando cambian los datos. `avisos` es undefined mientras carga.
 */
export function useAvisos(actor: Actor | null) {
  const avisos = useConsulta<AvisoCliente[]>(actor ? `avisos:${actor.tipo}:${actor.id}` : 'avisos:sin-sesion', (r) =>
    actor ? r.listarAvisos(actor) : Promise.resolve([]),
  )
  const marcar = useCallback(
    (ids: readonly string[] | 'todos') => {
      if (!actor) return Promise.resolve()
      return repositorio()
        .marcarAvisosLeidos(ids, actor)
        .catch((e: unknown) => avisarFallo('avisos', e))
    },
    [actor],
  )
  return { avisos, sinLeer: avisos ? avisosSinLeer(avisos) : 0, marcar }
}
