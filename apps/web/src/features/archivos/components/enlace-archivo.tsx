'use client'

import { useState, type ReactNode } from 'react'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'

/**
 * «Ver archivo» para el equipo: pide un enlace que vence y lo abre en otra pestaña. Si a esta
 * persona no le toca verlo o el archivo ya no se guarda (en la demo nunca), muestra `sinArchivo`.
 */
export function EnlaceArchivo({
  archivoId,
  etiqueta = 'Ver archivo',
  sinArchivo = null,
}: {
  archivoId: string
  etiqueta?: string
  sinArchivo?: ReactNode
}) {
  // Primero se revisa si hay algo que abrir; al tocar se pide un enlace nuevo (los enlaces vencen).
  const hay = useConsulta(`archivo:${archivoId}`, (r) => r.enlaceArchivo(archivoId))
  const [error, setError] = useState(false)

  if (hay === undefined) return null
  if (hay === null) return <>{sinArchivo}</>

  async function abrir() {
    setError(false)
    // Se abre la pestaña antes de esperar a la red para que el navegador no la bloquee.
    const ventana = window.open('', '_blank')
    const url = await repositorio()
      .enlaceArchivo(archivoId)
      .catch(() => null)
    if (url && ventana) {
      ventana.opener = null
      ventana.location.href = url
      return
    }
    ventana?.close()
    setError(true)
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={abrir}
        className="font-semibold text-anil underline underline-offset-2 hover:text-anil-d focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-anil"
      >
        {etiqueta}
      </button>
      {error && (
        <span role="alert" className="text-[12.5px] text-coral-d">
          No pudimos abrirlo. Intenta de nuevo.
        </span>
      )}
    </span>
  )
}
