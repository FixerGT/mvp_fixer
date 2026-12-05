import type { Coordenadas } from './coordenadas'

/**
 * Enlaces universales para que el personal abra la ruta en su aplicación de navegación.
 * No llevan claves ni datos de la cuenta: solo el destino.
 * Con pin se usa el punto exacto; sin pin, la dirección escrita.
 */
export type Destino = Coordenadas | { texto: string }

const punto = (c: Coordenadas) => `${c.lat.toFixed(6)},${c.lng.toFixed(6)}`

export function enlaceGoogleMaps(d: Destino): string {
  if ('texto' in d) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.texto)}`
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${punto(d)}`
}

export function enlaceWaze(d: Destino): string {
  if ('texto' in d) return `https://waze.com/ul?q=${encodeURIComponent(d.texto)}&navigate=yes`
  return `https://waze.com/ul?ll=${punto(d)}&navigate=yes`
}
