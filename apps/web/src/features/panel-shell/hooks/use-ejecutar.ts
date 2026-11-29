'use client'

import type { AccionInput } from '@fixer/domain'
import { useCallback, useState } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { mensajeError } from '../model/errores'
import { useAvisos } from './use-avisos'
import { usePanel } from './use-panel'

/**
 * Ejecuta una acción sobre una solicitud como el usuario actual.
 * Las reglas las decide el dominio: si algo no se puede, aquí solo se muestra el motivo.
 */
export function useEjecutar(solicitudId: string) {
  const { actor } = usePanel()
  const avisar = useAvisos()
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const ejecutar = useCallback(
    async (accion: AccionInput, exito: string): Promise<boolean> => {
      setOcupado(true)
      const r = await repositorio().ejecutar(solicitudId, accion, actor)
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
    [solicitudId, actor, avisar],
  )

  return { ejecutar, error, setError, ocupado }
}
