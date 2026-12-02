'use client'

import Link from 'next/link'
import { claseBoton } from '@/shared/ui/boton'
import { ACCESO_POR_ROL, CTA_POR_SESION } from '../content/textos'
import { CLAVES_ACCESO, useClaveAcceso, type ClaveAcceso } from '../model/rol'

type Estilo = 'principal' | 'secundario' | 'sol' | 'contorno-claro'

/** Botón secundario sobre fondo añil: borde y texto blancos. */
const CONTORNO_CLARO =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-6 font-bold whitespace-nowrap ' +
  'border-2 border-white/80 text-white transition-colors duration-150 hover:bg-white/10'

function clase(estilo: Estilo, extra = '') {
  return estilo === 'contorno-claro' ? `${CONTORNO_CLARO} ${extra}` : claseBoton(estilo, extra)
}

/** Dónde van los botones: barra superior, barra fija de abajo en móvil o cierre. */
type Lugar = 'nav' | 'barra' | 'cierre'

const LUGARES: Record<
  Lugar,
  { grupo: (cantidad: number) => string; alta: Estilo; entrada: Estilo; extra: string }
> = {
  // Arriba manda "Ingresar"; en el cierre, crear la cuenta o postularse.
  nav: {
    grupo: () => 'flex items-center gap-3',
    alta: 'secundario',
    entrada: 'principal',
    extra: 'min-h-[46px] px-5',
  },
  barra: {
    grupo: (n) => `grid gap-3 ${n > 1 ? 'grid-cols-2' : 'grid-cols-1'}`,
    alta: 'secundario',
    entrada: 'principal',
    extra: 'min-h-[50px] px-3',
  },
  cierre: {
    grupo: () => 'mt-10 flex flex-col gap-3 sm:flex-row sm:gap-4',
    alta: 'sol',
    entrada: 'contorno-claro',
    extra: 'px-8',
  },
}

/** Los dos enlaces de cada grupo: el de alta (o el secundario con sesión) y el de entrada. */
function enlacesDe(clave: ClaveAcceso) {
  if (clave === 'cliente' || clave === 'oficio') {
    const a = ACCESO_POR_ROL[clave]
    return { alta: a.alta, entrada: a.ingresar }
  }
  const s = CTA_POR_SESION[clave.slice('sesion-'.length) as keyof typeof CTA_POR_SESION]
  return { alta: s.secundario, entrada: s.principal }
}

function Grupo({ clave, lugar, pendiente }: { clave: ClaveAcceso; lugar: Lugar; pendiente?: boolean }) {
  const l = LUGARES[lugar]
  const { alta, entrada } = enlacesDe(clave)
  // Con un solo enlace (sesión de equipo o de personal), ese es el destacado.
  const estiloEntrada = alta ? l.entrada : lugar === 'cierre' ? 'sol' : 'principal'
  return (
    <div className={l.grupo(alta ? 2 : 1)} data-solo-acceso={pendiente ? clave : undefined}>
      {alta && (
        <Link href={alta.href} className={clase(l.alta, l.extra)}>
          {alta.texto}
        </Link>
      )}
      <Link href={entrada.href} className={clase(estiloEntrada, l.extra)}>
        {entrada.texto}
      </Link>
    </div>
  )
}

/**
 * Botones de entrada de la portada. Sin sesión dependen del rol elegido
 * (cliente: Crear cuenta / Ingresar; quien quiere trabajar: Postularme / Ingresar).
 * Con sesión llevan a lo suyo: Mi hogar, el panel o sus servicios.
 */
export function BotonesAcceso({ lugar }: { lugar: Lugar }) {
  const clave = useClaveAcceso()
  if (clave) return <Grupo clave={clave} lugar={lugar} />
  // Antes de hidratar se pintan todos los grupos y el CSS deja ver el que marcó el script en línea.
  return (
    <>
      {CLAVES_ACCESO.map((c) => (
        <Grupo key={c} clave={c} lugar={lugar} pendiente />
      ))}
    </>
  )
}
