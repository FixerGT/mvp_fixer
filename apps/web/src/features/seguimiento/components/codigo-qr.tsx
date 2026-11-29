'use client'

import { useMemo } from 'react'
import { trazoQr } from '../model/qr'

/**
 * QR como SVG de React (sin insertar HTML): el trazo se arma solo con números.
 * Negro sobre blanco y con margen, para que la cámara lo lea aun con poca luz.
 */
export function CodigoQr({ contenido, etiqueta }: { contenido: string; etiqueta: string }) {
  const { lado, d } = useMemo(() => trazoQr(contenido), [contenido])
  return (
    <svg
      role="img"
      aria-label={etiqueta}
      viewBox={`0 0 ${lado} ${lado}`}
      shapeRendering="crispEdges"
      className="block h-auto w-full rounded-control bg-white"
    >
      <rect width={lado} height={lado} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  )
}
