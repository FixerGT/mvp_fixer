export interface RegistroUbicacion {
  lat: number
  lng: number
  precisionM: number
}

export interface ObtenerUbicacion {
  (): Promise<RegistroUbicacion | null>
}

const TIMEOUT_MS = 10_000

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
        { enableHighAccuracy: true, timeout: TIMEOUT_MS, maximumAge: 0 },
      )
    })
}