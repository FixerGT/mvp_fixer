'use client'

import type { SugerenciaVisible } from '@fixer/data'
import type { Solicitud } from '@fixer/domain'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'

/**
 * Personas para asignar, de mejor a peor, con puntaje y motivos (las calcula el dominio vía el
 * repositorio). `undefined` mientras carga; `null` si no aplica o el servidor aún no lo tiene.
 */
export function useSugerencias(s: Pick<Solicitud, 'id' | 'actualizadaEn'> | null, activo = true) {
  const { actor } = usePanel()
  const clave = s && activo ? `sugerencias:${s.id}:${s.actualizadaEn}` : 'sugerencias:off'
  return useConsulta<SugerenciaVisible[] | null>(clave, async (r) => {
    if (!s || !activo) return null
    const res = await r.sugerenciasAsignacion(s.id, actor)
    return res.ok ? res.valor : null
  })
}

/** La primera persona apta: la sugerida. */
export function sugeridaDe(lista: readonly SugerenciaVisible[] | null | undefined): SugerenciaVisible | null {
  return lista?.find((x) => x.apta) ?? null
}
