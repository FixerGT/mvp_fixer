'use client'

import type { ResultadoRepo } from '@fixer/data'
import type { Actor } from '@fixer/domain'
import { useCallback, useState } from 'react'
import { useAvisos } from '@/features/panel-shell/hooks/use-avisos'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { mensajeError } from '@/features/panel-shell/model/errores'
import { repositorio } from '@/shared/lib/repositorio'

type Repo = ReturnType<typeof repositorio>

/** Guarda un cambio de catálogo (proveedor, usuario o servicio) como el usuario actual. */
export function useGuardar() {
  const { actor } = usePanel()
  const avisar = useAvisos()
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const guardar = useCallback(
    async <T>(
      fn: (r: Repo, a: Actor) => Promise<ResultadoRepo<T>>,
      exito: string,
    ): Promise<boolean> => {
      setOcupado(true)
      const r = await fn(repositorio(), actor)
      setOcupado(false)
      if (r.ok) {
        setError(null)
        avisar('ok', exito)
        return true
      }
      const msg = mensajeError(r.error)
      setError(msg)
      avisar('error', msg)
      return false
    },
    [actor, avisar],
  )

  return { guardar, error, setError, ocupado }
}

/** Id corto para registros nuevos de la demo. */
export function nuevoId(prefijo: string): string {
  return `${prefijo}-${crypto.randomUUID().slice(0, 8)}`
}
