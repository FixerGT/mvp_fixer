'use client'

import type { VerificacionHogar } from '@fixer/domain'
import { useConsulta } from '@/shared/lib/repositorio'

/**
 * Cómo se verificó la casa: null si está por verificar, undefined mientras carga.
 * No abre la dirección (no deja `vio_direccion` en la bitácora).
 */
export function useVerificacionHogar(hogarId: string): VerificacionHogar | null | undefined {
  return useConsulta(`verificacion-hogar:${hogarId}`, (r) => r.verificacionHogar(hogarId))
}
