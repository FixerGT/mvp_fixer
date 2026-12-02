import type { Hogar, Solicitud } from '@fixer/domain'

/** Filtros sencillos del historial: por casa y por cómo terminó. */
export type FiltroEstado = 'todos' | 'terminados' | 'cancelados'

export interface FiltroHistorial {
  /** `todas` o el id de una casa. */
  hogarId: string
  estado: FiltroEstado
}

export const FILTRO_INICIAL: FiltroHistorial = { hogarId: 'todas', estado: 'todos' }

export const ETIQUETA_FILTRO: Record<FiltroEstado, string> = {
  todos: 'Todos',
  terminados: 'Terminados',
  cancelados: 'Cancelados',
}

export interface GrupoCasa {
  hogarId: string
  nombre: string
  solicitudes: Solicitud[]
}

export function filtrarHistorial(solicitudes: readonly Solicitud[], f: FiltroHistorial): Solicitud[] {
  return solicitudes
    .filter((s) => f.hogarId === 'todas' || s.hogarId === f.hogarId)
    .filter((s) =>
      f.estado === 'terminados' ? s.estado === 'cerrada' : f.estado === 'cancelados' ? s.estado === 'cancelada' : true,
    )
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadaEn.localeCompare(a.creadaEn))
}

/** Agrupa por casa, en el orden de las casas guardadas. Las de casas archivadas van al final. */
export function agruparPorCasa(solicitudes: readonly Solicitud[], hogares: readonly Hogar[]): GrupoCasa[] {
  const grupos: GrupoCasa[] = hogares.map((h) => ({ hogarId: h.id, nombre: h.alias, solicitudes: [] }))
  const otras: GrupoCasa = { hogarId: 'otras', nombre: 'Otras casas', solicitudes: [] }
  for (const s of solicitudes) {
    const g = grupos.find((x) => x.hogarId === s.hogarId) ?? otras
    g.solicitudes.push(s)
  }
  return [...grupos, otras].filter((g) => g.solicitudes.length > 0)
}
