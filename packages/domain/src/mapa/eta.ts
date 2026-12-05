import type { FixoConfig } from '../config/fixo.config'
import { distanciaEntre, type Coordenadas } from './coordenadas'

/** Tiempo estimado de llegada. `rutas`: lo calculó un servicio de rutas; `linea_recta`: estimado. */
export interface EstimacionLlegada {
  minutos: number
  /** Distancia por calle (rutas) o en línea recta (estimado). */
  distanciaM: number
  fuente: 'rutas' | 'linea_recta'
}

type ConfigEta = Pick<FixoConfig['enCamino'], 'velocidadUrbanaKmh' | 'factorDesvio'>

const minutosDeSegundos = (s: number) => Math.max(1, Math.round(s / 60))

/**
 * Estimado sin servicio de rutas: distancia en línea recta × factor de desvío a la velocidad
 * media en ciudad. Siempre da al menos 1 minuto.
 */
export function etaLineaRecta(distanciaM: number, config: ConfigEta): EstimacionLlegada {
  const metrosPorSegundo = (config.velocidadUrbanaKmh * 1000) / 3600
  const segundos = (distanciaM * config.factorDesvio) / metrosPorSegundo
  return { minutos: minutosDeSegundos(segundos), distanciaM, fuente: 'linea_recta' }
}

/**
 * URL de una consulta a un servicio compatible con OSRM:
 * `{base}/route/v1/driving/{lng},{lat};{lng},{lat}?overview=false`.
 */
export function urlRutaOsrm(base: string, origen: Coordenadas, destino: Coordenadas): string {
  const b = base.replace(/\/+$/, '')
  const p = (c: Coordenadas) => `${c.lng.toFixed(5)},${c.lat.toFixed(5)}`
  return `${b}/route/v1/driving/${p(origen)};${p(destino)}?overview=false`
}

/** Lee la respuesta de OSRM. Devuelve null si no trae una ruta válida. */
export function leerRutaOsrm(json: unknown): { duracionS: number; distanciaM: number } | null {
  if (!json || typeof json !== 'object') return null
  const r = json as { code?: unknown; routes?: Array<{ duration?: unknown; distance?: unknown }> }
  if (r.code !== 'Ok' || !Array.isArray(r.routes)) return null
  const ruta = r.routes[0]
  if (!ruta || typeof ruta.duration !== 'number' || typeof ruta.distance !== 'number') return null
  if (!Number.isFinite(ruta.duration) || ruta.duration < 0) return null
  return { duracionS: ruta.duration, distanciaM: ruta.distance }
}

export interface OpcionesEstimador {
  /** Base del servicio de rutas (OSRM). Sin ella, siempre se estima en línea recta. */
  urlRutas: string | null
  /** Hace la consulta y devuelve el JSON (o lanza un error). Se inyecta: el dominio no usa la red. */
  buscar: (url: string) => Promise<unknown>
  ahoraMs: () => number
  config: Pick<FixoConfig['enCamino'], 'velocidadUrbanaKmh' | 'factorDesvio' | 'rutas'>
}

export interface EstimadorLlegada {
  estimar(origen: Coordenadas, destino: Coordenadas): Promise<EstimacionLlegada>
}

/** Agrupa puntos cercanos (~100 m) para reusar la misma consulta. */
const claveTramo = (o: Coordenadas, d: Coordenadas) =>
  `${o.lat.toFixed(3)},${o.lng.toFixed(3)};${d.lat.toFixed(4)},${d.lng.toFixed(4)}`

/**
 * Calcula el tiempo de llegada con un servicio de rutas, sin cargarlo:
 * - reusa la respuesta del mismo tramo durante `cacheSeg`;
 * - consulta como mucho una vez cada `intervaloMinSeg`; entre consultas ajusta la última ruta
 *   según cuánto se acercó la persona;
 * - si no hay servicio, falla o tarda, estima en línea recta.
 */
export function crearEstimadorLlegada(op: OpcionesEstimador): EstimadorLlegada {
  const cache = new Map<string, { en: number; valor: EstimacionLlegada }>()
  let ultimaConsulta = -Infinity
  /** Última ruta buscada: duración por calle y distancia en línea recta de ese momento. */
  let ultimaRuta: { duracionS: number; distanciaM: number; lineaM: number; destino: string } | null = null
  const { rutas } = op.config

  return {
    async estimar(origen, destino) {
      const lineaM = distanciaEntre(origen, destino)
      const recta = etaLineaRecta(lineaM, op.config)
      if (!op.urlRutas) return recta

      const ahora = op.ahoraMs()
      const clave = claveTramo(origen, destino)
      const guardada = cache.get(clave)
      if (guardada && ahora - guardada.en < rutas.cacheSeg * 1000) return guardada.valor

      const destinoClave = clave.split(';')[1]!
      if (ahora - ultimaConsulta < rutas.intervaloMinSeg * 1000) {
        // Sin consultar otra vez: la última ruta, en proporción a lo que falta en línea recta.
        if (ultimaRuta && ultimaRuta.destino === destinoClave && ultimaRuta.lineaM > 0) {
          const k = lineaM / ultimaRuta.lineaM
          return {
            minutos: minutosDeSegundos(ultimaRuta.duracionS * k),
            distanciaM: Math.round(ultimaRuta.distanciaM * k),
            fuente: 'rutas',
          }
        }
        return recta
      }

      ultimaConsulta = ahora
      try {
        const ruta = leerRutaOsrm(await op.buscar(urlRutaOsrm(op.urlRutas, origen, destino)))
        if (!ruta) return recta
        const valor: EstimacionLlegada = {
          minutos: minutosDeSegundos(ruta.duracionS),
          distanciaM: Math.round(ruta.distanciaM),
          fuente: 'rutas',
        }
        for (const [k, v] of cache) if (ahora - v.en >= rutas.cacheSeg * 1000) cache.delete(k)
        cache.set(clave, { en: ahora, valor })
        ultimaRuta = { ...ruta, lineaM, destino: destinoClave }
        return valor
      } catch {
        return recta
      }
    },
  }
}
