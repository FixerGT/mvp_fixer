import { FIXO_CONFIG, crearEstimadorLlegada, type EstimadorLlegada } from '@fixer/domain'

/**
 * Estimador de llegada de la pantalla. Usa el servicio de rutas de `NEXT_PUBLIC_RUTAS_URL`
 * (compatible con OSRM) si está configurado; si no, o si falla, estima en línea recta.
 * El servidor público de OSRM (router.project-osrm.org) es de demostración: no lo uses de forma
 * intensiva. Para producción, un servidor propio u otro servicio con acuerdo de uso.
 * Fase 3: el cálculo pasa al servidor y esta pantalla solo lo muestra.
 */
let instancia: EstimadorLlegada | null = null

export function estimadorLlegada(): EstimadorLlegada {
  instancia ??= crearEstimadorLlegada({
    urlRutas: process.env.NEXT_PUBLIC_RUTAS_URL?.trim() || null,
    buscar: async (url) => {
      const r = await fetch(url, {
        signal: AbortSignal.timeout(FIXO_CONFIG.enCamino.rutas.esperaMaxMs),
        referrerPolicy: 'no-referrer',
      })
      if (!r.ok) throw new Error(`Rutas: ${r.status}`)
      return r.json()
    },
    ahoraMs: () => Date.now(),
    config: FIXO_CONFIG.enCamino,
  })
  return instancia
}
