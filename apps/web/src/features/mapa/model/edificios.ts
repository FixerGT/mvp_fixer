/**
 * Edificios en 3D, solo donde el estilo trae datos de edificios (esquema OpenMapTiles:
 * capa `building` con `render_height`). En Guatemala esos datos son escasos: si el estilo no
 * los trae, no se agrega nada y el mapa solo se inclina.
 */

interface CapaEstilo {
  id: string
  type: string
  source?: string
  'source-layer'?: string
}

interface EstiloMinimo {
  layers: CapaEstilo[]
  sources: Record<string, { type: string }>
}

export const ID_CAPA_EDIFICIOS_3D = 'fixer-edificios-3d'

export interface CapaExtrusion {
  id: string
  type: 'fill-extrusion'
  source: string
  'source-layer': string
  minzoom: number
  paint: Record<string, unknown>
}

/** La capa de extrusión que se puede agregar, o null si no hay datos o ya hay 3D. */
export function capaEdificios3D(estilo: EstiloMinimo | null | undefined): CapaExtrusion | null {
  if (!estilo) return null
  if (estilo.layers.some((c) => c.type === 'fill-extrusion')) return null
  const capa = estilo.layers.find(
    (c) => c['source-layer'] === 'building' && c.source && estilo.sources[c.source]?.type === 'vector',
  )
  if (!capa?.source) return null
  return {
    id: ID_CAPA_EDIFICIOS_3D,
    type: 'fill-extrusion',
    source: capa.source,
    'source-layer': 'building',
    minzoom: 15,
    paint: {
      'fill-extrusion-color': '#d9d6ee',
      'fill-extrusion-height': ['coalesce', ['get', 'render_height'], ['get', 'height'], 6],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0],
      'fill-extrusion-opacity': 0.75,
    },
  }
}
