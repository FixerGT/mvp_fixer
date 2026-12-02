'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

/** Aviso de una sola vez que deja la entrada para la pantalla siguiente. */
const CLAVE_AVISO = 'fixer-aviso-entrada'

export function dejarAvisoEntrada(mensaje: string) {
  try {
    window.sessionStorage.setItem(CLAVE_AVISO, mensaje)
  } catch {
    /* sin almacenamiento: se entra igual, sin el aviso */
  }
}

function tomarAviso(): string | null {
  try {
    const m = window.sessionStorage.getItem(CLAVE_AVISO)
    if (m) window.sessionStorage.removeItem(CLAVE_AVISO)
    return m
  } catch {
    return null
  }
}

/**
 * Muestra el aviso que dejó la entrada (p. ej. «Ya tenías cuenta: te llevamos a Mi hogar») al
 * llegar a la pantalla del cliente. Se lee en un efecto: en el servidor y al hidratar no hay aviso.
 */
export function AvisoEntrada() {
  const pathname = usePathname()
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => {
    const m = tomarAviso()
    // Lee un valor de una sola vez del navegador al llegar a cada pantalla.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (m) setAviso(m)
  }, [pathname])

  // La región viva existe siempre, para que el lector de pantalla anuncie el aviso al aparecer.
  return (
    <div role="status" className={aviso ? 'mx-auto w-full max-w-5xl px-4 pt-4 md:px-8' : undefined}>
      {aviso && (
        <p className="flex items-start justify-between gap-3 rounded-control border border-ok/30 bg-ok-l px-4 py-3 text-[15px] font-medium text-ink">
          <span>{aviso}</span>
          <button
            type="button"
            onClick={() => setAviso(null)}
            className="-my-2 -mr-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-mut hover:text-ink"
            aria-label="Cerrar aviso"
          >
            <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M3 3l10 10M13 3 3 13" />
            </svg>
          </button>
        </p>
      )}
    </div>
  )
}
