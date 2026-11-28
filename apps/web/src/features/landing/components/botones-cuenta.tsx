'use client'

import Link from 'next/link'
import { claseBoton } from '@/shared/ui/boton'
import { BOTONES, ENLACES } from '../content/textos'
import { useLanding } from '../model/rol'

type Estilo = 'principal' | 'secundario' | 'sol' | 'contorno-claro'

/** Botón secundario sobre fondo añil: borde y texto blancos. */
const CONTORNO_CLARO =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-6 font-bold whitespace-nowrap ' +
  'border-2 border-white/80 text-white transition-colors duration-150 hover:bg-white/10'

function clase(estilo: Estilo, extra = '') {
  return estilo === 'contorno-claro' ? `${CONTORNO_CLARO} ${extra}` : claseBoton(estilo, extra)
}

function IconoExterno() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 3h4v4M13 3 7 9M11 9.5V13H3V5h3.5" />
    </svg>
  )
}

/** "Crear cuenta": el cliente va a /solicitar; quien ofrece su oficio, a fixer.gt/oportunidades. */
export function CrearCuenta({ estilo, className }: { estilo: Estilo; className?: string }) {
  const { rol } = useLanding()
  if (rol === 'oficio') {
    return (
      <a href={ENLACES.oportunidades} target="_blank" rel="noopener" className={clase(estilo, className)}>
        {BOTONES.crearCuenta}
        <IconoExterno />
        <span className="sr-only">{BOTONES.otraPestana}</span>
      </a>
    )
  }
  return (
    <Link href={ENLACES.solicitar} className={clase(estilo, className)}>
      {BOTONES.crearCuenta}
    </Link>
  )
}

/** "Ingresar": abre el diálogo para buscar tu servicio con tu número de WhatsApp. */
export function Ingresar({ estilo, className }: { estilo: Estilo; className?: string }) {
  const { abrirIngresar } = useLanding()
  return (
    <button type="button" aria-haspopup="dialog" onClick={abrirIngresar} className={clase(estilo, className)}>
      {BOTONES.ingresar}
    </button>
  )
}
