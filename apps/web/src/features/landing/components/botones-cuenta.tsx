'use client'

import Link from 'next/link'
import { claseBoton } from '@/shared/ui/boton'
import { useSesion, type TipoSesion } from '@/features/acceso/hooks/use-sesion'
import { CTA_POR_SESION } from '../content/textos'
import { useLanding } from '../model/dialogo'

type Estilo = 'principal' | 'secundario' | 'sol' | 'contorno-claro'

const CONTORNO_CLARO =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-6 font-bold whitespace-nowrap ' +
  'border-2 border-white/80 text-white transition-colors duration-150 hover:bg-white/10'

function clase(estilo: Estilo, extra = '') {
  return estilo === 'contorno-claro' ? `${CONTORNO_CLARO} ${extra}` : claseBoton(estilo, extra)
}

function claveCta(tipo: TipoSesion | undefined): keyof typeof CTA_POR_SESION {
  if (!tipo) return 'sin_sesion'
  if (tipo === 'cliente' || tipo === 'equipo' || tipo === 'proveedor') return tipo
  return 'sin_sesion'
}

export function CrearCuenta({ estilo, className }: { estilo: Estilo; className?: string }) {
  const sesion = useSesion()
  const cta = CTA_POR_SESION[claveCta(sesion?.tipo)]
  return (
    <Link href={cta.principal.href} className={clase(estilo, className)}>
      {cta.principal.texto}
    </Link>
  )
}

export function Ingresar({ estilo, className }: { estilo: Estilo; className?: string }) {
  const sesion = useSesion()
  const { abrirIngresar } = useLanding()
  const cta = CTA_POR_SESION[claveCta(sesion?.tipo)]
  const sec = cta.secundario

  if (sec.href) {
    return (
      <Link href={sec.href} className={clase(estilo, className)}>
        {sec.texto}
      </Link>
    )
  }

  return (
    <button type="button" onClick={() => abrirIngresar()} className={clase(estilo, className)}>
      {sec.texto}
    </button>
  )
}

/** Enlace discreto en el nav cuando hay sesión de equipo (la landing sigue siendo para clientes). */
export function EnlaceNavSesion() {
  const sesion = useSesion()
  if (!sesion) return null
  const cta = CTA_POR_SESION[claveCta(sesion.tipo)]
  const extra = cta.navPanel ?? cta.navProveedor
  if (!extra) return null
  return (
    <Link
      href={extra.href}
      className="hidden text-[13px] font-semibold text-mut underline underline-offset-4 hover:text-anil md:inline"
    >
      {extra.texto}
    </Link>
  )
}