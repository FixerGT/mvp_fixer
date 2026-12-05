'use client'

import { FIXO_CONFIG, etaLineaRecta, type Coordenadas, type EstimacionLlegada } from '@fixer/domain'
import { useEffect, useState } from 'react'
import { estimadorLlegada } from '../lib/estimador'

/**
 * Tiempo estimado de llegada.
 * - Con la ubicación y el pin: servicio de rutas (si hay) o línea recta.
 * - Sin el pin pero con la distancia a la casa (equipo): línea recta.
 * - Sin nada de eso, o con la ubicación vieja: null.
 */
export function useEta({
  origen,
  destino,
  distanciaM,
  vigente,
}: {
  origen: Coordenadas | null
  destino: Coordenadas | null
  distanciaM: number | null
  vigente: boolean
}): EstimacionLlegada | null {
  const clave = vigente && origen && destino ? `${origen.lat},${origen.lng};${destino.lat},${destino.lng}` : null
  const [calculada, setCalculada] = useState<{ clave: string; eta: EstimacionLlegada } | null>(null)

  useEffect(() => {
    if (!clave || !origen || !destino) return
    let vivo = true
    void estimadorLlegada()
      .estimar(origen, destino)
      .then((eta) => {
        if (vivo) setCalculada({ clave, eta })
      })
    return () => {
      vivo = false
    }
    // `clave` resume origen y destino.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave])

  if (!vigente) return null
  const recta = distanciaM != null ? etaLineaRecta(distanciaM, FIXO_CONFIG.enCamino) : null
  // Mientras llega el cálculo nuevo, el anterior (o la línea recta) para que no parpadee.
  if (clave) return calculada?.eta ?? recta
  return recta
}
