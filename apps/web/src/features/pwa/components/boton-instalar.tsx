'use client'

import { useSyncExternalStore } from 'react'
import { INSTALAR } from '../content/textos'
import { useInstalar } from '../hooks/use-instalar'

/** No empieza con `fixer-`: así no se borra al cerrar sesión (es del teléfono, no de la cuenta). */
const CLAVE_OCULTO = 'fx-instalar-oculto'
const EVENTO_OCULTO = 'fx-instalar-oculto'

/** Escondido en esta visita aunque no haya almacenamiento. */
let ocultoEnMemoria = false

function leerOculto(): boolean {
  if (ocultoEnMemoria) return true
  try {
    return window.localStorage.getItem(CLAVE_OCULTO) === '1'
  } catch {
    return false
  }
}

function suscribirOculto(aviso: () => void) {
  window.addEventListener(EVENTO_OCULTO, aviso)
  window.addEventListener('storage', aviso)
  return () => {
    window.removeEventListener(EVENTO_OCULTO, aviso)
    window.removeEventListener('storage', aviso)
  }
}

function ocultar() {
  ocultoEnMemoria = true
  try {
    window.localStorage.setItem(CLAVE_OCULTO, '1')
  } catch {
    /* sin almacenamiento: se oculta solo en esta visita */
  }
  window.dispatchEvent(new Event(EVENTO_OCULTO))
}

/**
 * Botón discreto para instalar Fixer en el teléfono. Solo aparece cuando el navegador lo permite
 * (Chrome en Android) y si la persona no lo escondió con «Ahora no».
 */
export function BotonInstalar({ className = '' }: { className?: string }) {
  const { disponible, instalar } = useInstalar()
  // Se lee del navegador sin tocar el primer render: en el servidor y al hidratar, «no oculto».
  const oculto = useSyncExternalStore(suscribirOculto, leerOculto, () => false)
  if (!disponible || oculto) return null

  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 font-ui ${className}`}>
      <button
        type="button"
        onClick={() => void instalar()}
        className="inline-flex min-h-11 items-center gap-2 rounded-control text-[14px] font-semibold text-anil underline underline-offset-4"
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          focusable="false"
        >
          <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
          <path d="M12 7v7M9 11.5l3 3 3-3M10.5 18.5h3" />
        </svg>
        {INSTALAR.boton}
      </button>
      <button
        type="button"
        onClick={ocultar}
        className="inline-flex min-h-11 items-center rounded-control text-[13px] text-mut hover:text-ink"
      >
        {INSTALAR.ocultar}
      </button>
    </div>
  )
}
