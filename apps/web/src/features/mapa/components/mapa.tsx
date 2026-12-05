'use client'

import dynamic from 'next/dynamic'
import type { PropsMapa } from './tipos'

export type { PropsMapa } from './tipos'

/**
 * Mapa cargado aparte y solo en el navegador: MapLibre no entra en el paquete de las demás
 * pantallas ni se dibuja en el servidor. Mientras carga, un cuadro del mismo tamaño.
 */
export const Mapa = dynamic<PropsMapa>(() => import('./mapa-interactivo'), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 items-center justify-center rounded-card border border-line bg-soft text-[14px] text-mut">
      Cargando mapa…
    </div>
  ),
})
