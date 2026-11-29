'use client'

import Link from 'next/link'
import { claseBoton } from '@/shared/ui/boton'
import { BOTONES, ENLACES } from '../content/textos'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { useLanding } from '../model/rol'

type Estilo = 'principal' | 'secundario' | 'sol' | 'contorno-claro'

/** Botón secundario sobre fondo añil: borde y texto blancos. */
const CONTORNO_CLARO =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-6 font-bold whitespace-nowrap ' +
  'border-2 border-white/80 text-white transition-colors duration-150 hover:bg-white/10'

function clase(estilo: Estilo, extra = '') {
  return estilo === 'contorno-claro' ? `${CONTORNO_CLARO} ${extra}` : claseBoton(estilo, extra)
}

export function CrearCuenta({ estilo, className }: { estilo: Estilo; className?: string }) {
  const { rol } = useLanding()
  const sesion = useSesion()
  if (sesion?.tipo === 'cliente') {
    return (
      <Link href={ENLACES.solicitar} className={clase(estilo, className)}>
        Pide una limpieza
      </Link>
    )
  }
  if (sesion?.tipo === 'equipo') {
    return (
      <Link href={ENLACES.trabaja} className={clase(estilo, className)}>
        Trabaja con Fixer
      </Link>
    )
  }
  if (rol === 'oficio') {
    return (
      <Link href={ENLACES.trabaja} className={clase(estilo, className)}>
        {BOTONES.crearCuenta}
      </Link>
    )
  }
  return (
    <Link href={ENLACES.ingresarCrear} className={clase(estilo, className)}>
      {BOTONES.crearCuenta}
    </Link>
  )
}

export function Ingresar({ estilo, className }: { estilo: Estilo; className?: string }) {
  const sesion = useSesion()
  const { rol } = useLanding()
  if (sesion?.tipo === 'cliente') {
    return (
      <Link href={ENLACES.miHogar} className={clase(estilo, className)}>
        Mi hogar
      </Link>
    )
  }
  if (sesion?.tipo === 'equipo') {
    return (
      <Link href={ENLACES.panelResumen} className={clase(estilo, className)}>
        Ir al panel
      </Link>
    )
  }
  const destino =
    rol === 'oficio' ? `${ENLACES.ingresar}?equipo=0` : ENLACES.ingresar
  return (
    <Link href={destino} className={clase(estilo, className)}>
      {BOTONES.ingresar}
    </Link>
  )
}