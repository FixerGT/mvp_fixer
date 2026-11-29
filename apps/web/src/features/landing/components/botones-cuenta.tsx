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

/** "Crear cuenta": el cliente va a /solicitar; quien ofrece su oficio, a /trabaja. */
export function CrearCuenta({ estilo, className }: { estilo: Estilo; className?: string }) {
  const { rol } = useLanding()
  if (rol === 'oficio') {
    return (
      <Link href={ENLACES.trabaja} className={clase(estilo, className)}>
        {BOTONES.crearCuenta}
      </Link>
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
