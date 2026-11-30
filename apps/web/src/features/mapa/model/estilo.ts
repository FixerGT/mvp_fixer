import type { StyleSpecification } from 'maplibre-gl'

/**
 * Estilo del mapa.
 * - Con `NEXT_PUBLIC_MAPA_ESTILO_URL` (p. ej. un estilo de MapTiler con su clave) se usa ese.
 * - Sin variable, mosaicos de OpenStreetMap, sin clave y con su atribución visible.
 *   La política de uso de OSM no permite uso intensivo: sirve para el piloto y las pruebas.
 *   Para producción conviene un proveedor (MapTiler, Stadia) o mosaicos propios (Protomaps).
 */
export const ATRIBUCION_OSM =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'

export const ESTILO_OSM: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: ATRIBUCION_OSM,
    },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
}

export function estiloMapa(url = process.env.NEXT_PUBLIC_MAPA_ESTILO_URL): string | StyleSpecification {
  const limpia = url?.trim()
  return limpia ? limpia : ESTILO_OSM
}
