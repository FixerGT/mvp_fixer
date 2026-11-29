import type { EntidadBitacora, EventoBitacora } from '@fixer/domain'
import { etiquetaAccion, etiquetaActor } from './cambios'

export type FiltroEntidad = 'todas' | EntidadBitacora

const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/**
 * Filtra la bitácora por tipo de entidad y por texto (quién, qué o sobre qué).
 * `nombreEntidad` traduce el id a algo legible (código de solicitud, nombre…).
 */
export function filtrarEventos(
  eventos: readonly EventoBitacora[],
  filtro: { entidad: FiltroEntidad; texto: string },
  nombreEntidad: (ev: EventoBitacora) => string,
): EventoBitacora[] {
  const q = sinTildes(filtro.texto.trim())
  return eventos.filter((ev) => {
    if (filtro.entidad !== 'todas' && ev.entidad !== filtro.entidad) return false
    if (!q) return true
    return sinTildes(
      [etiquetaActor(ev.actor), etiquetaAccion(ev), nombreEntidad(ev)].join(' '),
    ).includes(q)
  })
}
