'use client'

import Link from 'next/link'
import { useSesionCliente } from '@/shared/lib/sesion'
import { ENCABEZADO } from '../content/textos'

const clase =
  'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-2 text-[15px] sm:px-3 font-semibold text-anil transition-colors hover:bg-anil-l'

/** "Entrar" o "Mi cuenta" en el encabezado del cliente, según haya sesión. */
export function EnlaceCuenta() {
  const token = useSesionCliente()
  // Antes de hidratar no se sabe: se reserva el espacio para que no salte.
  if (token === undefined) return <span aria-hidden className="inline-block min-h-11 w-20" />
  if (!token)
    return (
      <Link href="/entrar" className={clase}>
        {ENCABEZADO.entrar}
      </Link>
    )
  return (
    <Link href="/mi" className={clase}>
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="hidden h-5 w-5 sm:block"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="8.5" r="3.5" />
        <path d="M5 20a7 7 0 0 1 14 0" />
      </svg>
      {ENCABEZADO.miCuenta}
    </Link>
  )
}
