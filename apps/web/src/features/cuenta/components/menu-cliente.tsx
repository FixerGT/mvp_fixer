'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { useSalir } from '@/features/acceso/hooks/use-salir'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { CampanaAvisos } from '@/features/avisos/components/campana-avisos'
import { MensajesCliente } from '@/features/chat/components/menu-mensajes'
import { MENU } from '../content/textos'

const claseEnlace =
  'inline-flex min-h-11 items-center whitespace-nowrap rounded-control px-2 text-[14px] font-semibold text-mut hover:bg-soft hover:text-ink sm:px-2.5 sm:text-[15px]'

/** Menú de Mi hogar en la barra del cliente. Solo aparece con sesión de cliente. */
export function MenuCliente() {
  const sesion = useSesion()
  const ruta = usePathname()
  const salir = useSalir('/')
  const [saliendo, setSaliendo] = useState(false)

  if (sesion?.tipo !== 'cliente') return null

  return (
    <nav aria-label={MENU.navegacion} className="flex items-center gap-0.5 sm:gap-1">
      <MensajesCliente />
      <CampanaAvisos />
      {MENU.secciones.map((s) => {
        const actual = ruta === s.href
        return (
          <Link
            key={s.href}
            href={s.href}
            aria-current={actual ? 'page' : undefined}
            className={`${claseEnlace} ${actual ? 'text-ink underline decoration-2 underline-offset-[6px]' : ''}`}
          >
            {s.texto}
          </Link>
        )
      })}
      <button
        type="button"
        disabled={saliendo}
        aria-busy={saliendo}
        onClick={() => {
          setSaliendo(true)
          void salir()
        }}
        className={`${claseEnlace} disabled:opacity-60`}
      >
        {saliendo ? MENU.saliendo : MENU.salir}
      </button>
    </nav>
  )
}
