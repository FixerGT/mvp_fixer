export interface RegistroUbicacion {
  lat: number
  lng: number
  precisionM: number
}

export interface ObtenerUbicacion {
  (): Promise<RegistroUbicacion | null>
}

const TIMEOUT_MS = 10_000
/**
 * Acepta una lectura de hasta 15 s. Mientras va en camino el teléfono ya sigue la ubicación
 * (`watchPosition`) y algunos navegadores no atienden otra lectura nueva al mismo tiempo; así
 * "Llegué" usa la lectura reciente en vez de esperar hasta agotar el tiempo.
 */
const MAXIMA_ANTIGUEDAD_MS = 15_000

/** Geolocalización del navegador; sin permiso o con error devuelve null. */
export function crearObtenerUbicacion(): ObtenerUbicacion {
  return () =>
    new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve(null)
        return
      }
      const timer = setTimeout(() => resolve(null), TIMEOUT_MS)
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          clearTimeout(timer)
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            precisionM: pos.coords.accuracy,
          })
        },
        () => {
          clearTimeout(timer)
          resolve(null)
        },
        { enableHighAccuracy: true, timeout: TIMEOUT_MS, maximumAge: MAXIMA_ANTIGUEDAD_MS },
      )
    })
}
