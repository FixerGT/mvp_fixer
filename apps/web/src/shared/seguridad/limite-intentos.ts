/**
 * Límite de intentos por IP para las puertas de código (piloto y demo).
 * En memoria: basta para un solo proceso; las puertas no existen en producción.
 */
export interface EstadoLimite {
  intentos: number
  desde: number
  bloqueadoHasta: number
}

export const VENTANA_MS = 15 * 60_000
export const MAX_INTENTOS = 10
export const BLOQUEO_MS = 60 * 60_000
const MAX_CLAVES = 5000

export function crearLimitador(ahora: () => number = Date.now) {
  const mapa = new Map<string, EstadoLimite>()
  return {
    /** Devuelve `false` si esa IP ya no puede intentar. Cuenta el intento. */
    permitir(clave: string): boolean {
      const t = ahora()
      let e = mapa.get(clave)
      if (e && e.bloqueadoHasta > t) return false
      if (!e || t - e.desde > VENTANA_MS) e = { intentos: 0, desde: t, bloqueadoHasta: 0 }
      e.intentos += 1
      if (e.intentos > MAX_INTENTOS) {
        e.bloqueadoHasta = t + BLOQUEO_MS
        mapa.set(clave, e)
        return false
      }
      mapa.delete(clave)
      mapa.set(clave, e)
      if (mapa.size > MAX_CLAVES) mapa.delete(mapa.keys().next().value as string)
      return true
    },
  }
}

export function ipDe(request: Request): string {
  const f = request.headers.get('x-forwarded-for')
  return (f?.split(',')[0] ?? request.headers.get('x-real-ip') ?? 'desconocida').trim()
}

/** Las puertas de prueba no existen en producción. */
export function puertasActivas(): boolean {
  const entorno = process.env.FIXER_ENTORNO ?? process.env.NODE_ENV
  return entorno !== 'produccion' && entorno !== 'production'
}
