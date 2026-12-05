'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useMemo } from 'react'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { RUTAS } from '@/shared/lib/rutas'
import { AVISOS } from '../content/textos'
import { useAvisos } from '../hooks/use-avisos'

/** Campana de avisos en la barra del cliente, con cuántos faltan por leer. */
export function CampanaAvisos() {
  const sesion = useSesion()
  const ruta = usePathname()
  const id = sesion?.tipo === 'cliente' ? sesion.id : null
  const actor = useMemo(() => (id ? { tipo: 'cliente' as const, id, nombre: '' } : null), [id])
  const { sinLeer } = useAvisos(actor)
  if (!actor) return null
  const actual = ruta === RUTAS.avisos

  return (
    <Link
      href={RUTAS.avisos}
      aria-label={AVISOS.campana(sinLeer)}
      aria-current={actual ? 'page' : undefined}
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-control text-mut hover:bg-soft hover:text-ink aria-[current=page]:text-ink"
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9z" />
        <path d="M10 19a2 2 0 0 0 4 0" />
      </svg>
      {sinLeer > 0 && (
        <span
          aria-hidden
          className="absolute top-1 right-1 grid h-5 min-w-5 place-items-center rounded-full bg-coral-d px-1 text-[11px] font-bold text-white tabular-nums"
        >
          {sinLeer > 9 ? '9+' : sinLeer}
        </span>
      )}
    </Link>
  )
}
