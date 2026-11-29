'use client'

import { FIXO_CONFIG, formatoTelefono } from '@fixer/domain'
import { useEffect, useRef } from 'react'
import { claseBoton } from '@/shared/ui/boton'
import { TEXTOS_PERSONAL as T } from '../content/textos'

/* Piezas de la vista del personal: letras grandes y áreas de toque amplias. */

/** Clase extra para los botones de esta vista: ancho completo y letra grande. */
export const GRANDE = 'w-full min-h-[60px] text-[20px]'

export function AvisoQuienEres({ className }: { className?: string }) {
  return (
    <p
      role="note"
      className={`rounded-control bg-sol-l px-4 py-3 text-[15px] text-sol-d ${className ?? ''}`}
    >
      {T.avisoDemo}
    </p>
  )
}

function IconoTelefono() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
    >
      <path d="M5 3h3.5l2 5-2.5 1.5a11 11 0 0 0 6.5 6.5L16 13.5l5 2V19a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z" />
    </svg>
  )
}

/** El contacto con el cliente pasa por Fixer: el personal no ve su teléfono. */
export function LlamarFixer({ className }: { className?: string }) {
  const numero = FIXO_CONFIG.whatsapp.numeroAtencion
  return (
    <a
      href={`tel:+502${numero}`}
      className={claseBoton('secundario', `${GRANDE} ${className ?? ''}`)}
    >
      <IconoTelefono />
      {T.llamarFixer}
      <span className="sr-only">, {formatoTelefono(numero)}</span>
    </a>
  )
}

/** Mensaje de error grande. Se anuncia al aparecer. */
export function MensajeError({
  texto,
  llamar = false,
  id,
}: {
  texto: string | null
  llamar?: boolean
  id?: string
}) {
  return (
    <div role="alert" id={id}>
      {texto && (
        <div className="mt-4 space-y-3 rounded-card border-2 border-coral-d/40 bg-coral-l px-4 py-3">
          <p className="text-[18px] font-semibold text-coral-d">{texto}</p>
          {llamar && <LlamarFixer />}
        </div>
      )}
    </div>
  )
}

/** Pone el foco en el título al cambiar de pantalla, para teclado y lectores de pantalla. */
export function useFocoAlMontar<T extends HTMLElement>(activo = true) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (activo) ref.current?.focus()
  }, [activo])
  return ref
}
