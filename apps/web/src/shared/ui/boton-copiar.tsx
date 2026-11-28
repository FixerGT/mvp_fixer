'use client'

import { useEffect, useRef, useState } from 'react'

interface BotonCopiarProps {
  /** Texto que se copia. */
  valor: string
  /** Qué se copia, para lectores de pantalla: "Copiar número de cuenta". */
  etiqueta: string
  className?: string
}

/** Botón pequeño que copia un texto y confirma con "Copiado". */
export function BotonCopiar({ valor, etiqueta, className }: BotonCopiarProps) {
  const [estado, setEstado] = useState<'listo' | 'copiado' | 'error'>('listo')
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (temporizador.current) clearTimeout(temporizador.current)
    },
    [],
  )

  async function copiar() {
    try {
      await navigator.clipboard.writeText(valor)
      setEstado('copiado')
    } catch {
      setEstado('error')
    }
    if (temporizador.current) clearTimeout(temporizador.current)
    temporizador.current = setTimeout(() => setEstado('listo'), 2500)
  }

  const texto =
    estado === 'copiado' ? 'Copiado' : estado === 'error' ? 'No se pudo copiar' : 'Copiar'

  return (
    <button
      type="button"
      onClick={copiar}
      aria-label={estado === 'listo' ? etiqueta : undefined}
      className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-semibold text-anil transition-colors hover:bg-anil-l ${className ?? ''}`}
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {estado === 'copiado' ? (
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        ) : (
          <>
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path d="M5 15V6a2 2 0 0 1 2-2h9" />
          </>
        )}
      </svg>
      <span aria-live="polite">{texto}</span>
    </button>
  )
}
