'use client'

import type { Actor } from '@fixer/domain'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { useConsulta } from '@/shared/lib/repositorio'

/** La persona del personal con sesión, como actor para el repositorio. null si no hay sesión. */
export function useActorPersonal(): Actor | null {
  const sesion = useSesion()
  const id = sesion?.tipo === 'proveedor' ? sesion.id : ''
  const nombre = useConsulta(id ? `nombre-personal:${id}` : 'nombre-personal:off', async (r) =>
    id ? ((await r.listarProveedores()).find((p) => p.id === id)?.nombre ?? '') : '',
  )
  if (!id) return null
  return { tipo: 'proveedor', id, nombre: nombre ?? '' }
}
