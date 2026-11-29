'use client'

import { useContext, type ReactNode } from 'react'
import { useEnCliente } from '@/shared/lib/repositorio'
import { PanelContexto } from '../hooks/use-panel'
import { Cargando } from './ui'

/**
 * Muestra su contenido cuando ya se sabe con qué usuario se entra (vive en el navegador).
 * Va dentro de cada página, así el marco siempre renderiza los segmentos de la ruta.
 */
export function ConPanel({ children }: { children: ReactNode }) {
  const enCliente = useEnCliente()
  const ctx = useContext(PanelContexto)
  return enCliente && ctx ? (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{children}</div>
  ) : (
    <Cargando texto="Abriendo el panel…" />
  )
}
