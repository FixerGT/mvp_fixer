import type { EnCaminoVisible, EstimacionLlegada } from '@fixer/domain'

/** "Rosa va en camino · llega en ~12 min". Sin tiempo si no hay ubicación reciente o pin. */
export function textoEnCamino(nombre: string, eta: EstimacionLlegada | null): string {
  return eta ? `${nombre} va en camino · llega en ~${eta.minutos} min` : `${nombre} va en camino`
}

/** Minutos desde la última ubicación, para "Ubicación de hace 3 min". */
export function minutosDesde(iso: string, ahoraMs: number): number {
  return Math.max(0, Math.floor((ahoraMs - Date.parse(iso)) / 60_000))
}

/** Detalle bajo el título: qué tan reciente es la ubicación. */
export function detalleUbicacion(v: EnCaminoVisible, ahoraMs: number): string {
  if (!v.posicion) return 'Esperando su ubicación.'
  const min = minutosDesde(v.posicion.en, ahoraMs)
  if (v.vigente) return min < 1 ? 'Ubicación de hace un momento.' : `Ubicación de hace ${min} min.`
  return `Su última ubicación es de hace ${min} min.`
}

/** Kilómetros con un decimal o metros redondeados: "2.3 km", "450 m". */
export function textoDistancia(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`
}
