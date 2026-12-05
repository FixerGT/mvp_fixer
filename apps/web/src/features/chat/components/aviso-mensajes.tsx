'use client'

import type { Actor } from '@fixer/domain'
import Link from 'next/link'
import { CHAT } from '../content/textos'
import { useNoLeidos } from '../hooks/use-chat'
import { Contador } from './contador'

/**
 * «Mensajes» con el contador de no leídos, para el menú del cliente y del personal.
 * Solo aparece si hay algo sin leer. Con un solo servicio, abre su conversación directo.
 * Aún sin notificaciones push: se preparan con la instalación en el teléfono.
 */
export function AvisoMensajes({
  actor,
  rutaServicio,
  rutaLista,
  className,
}: {
  actor: Actor | null
  rutaServicio: (solicitudId: string) => string
  rutaLista: string
  className?: string
}) {
  const noLeidos = useNoLeidos(actor)
  if (!noLeidos || noLeidos.total === 0) return null
  const ids = Object.keys(noLeidos.porSolicitud)
  const href = ids.length === 1 ? `${rutaServicio(ids[0]!)}?mensajes=1` : rutaLista

  return (
    <Link href={href} className={`inline-flex min-h-11 items-center gap-1.5 ${className ?? ''}`}>
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 5h16v11H9l-5 4z" />
      </svg>
      {/* En teléfonos angostos queda el ícono con el número; el nombre sigue para lectores. */}
      <span className="max-sm:sr-only">{CHAT.boton}</span>
      <Contador n={noLeidos.total} />
    </Link>
  )
}
