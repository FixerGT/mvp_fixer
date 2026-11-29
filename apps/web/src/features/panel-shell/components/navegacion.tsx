'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ComponentType, SVGProps } from 'react'
import {
  IconoAgenda,
  IconoAjustes,
  IconoBandeja,
  IconoBitacora,
  IconoPersonas,
  IconoResumen,
} from './iconos'

interface Item {
  href: string
  texto: string
  Icono: ComponentType<SVGProps<SVGSVGElement>>
  soloAdmin?: boolean
  activo: (ruta: string) => boolean
}

const ITEMS: Item[] = [
  {
    href: '/panel/resumen',
    texto: 'Resumen',
    Icono: IconoResumen,
    activo: (r) => r === '/panel/resumen',
  },
  {
    href: '/panel',
    texto: 'Bandeja',
    Icono: IconoBandeja,
    activo: (r) => r === '/panel' || r.startsWith('/panel/solicitud'),
  },
  {
    href: '/panel/proveedores',
    texto: 'Proveedores',
    Icono: IconoPersonas,
    activo: (r) => r.startsWith('/panel/proveedores'),
  },
  {
    href: '/panel/postulaciones',
    texto: 'Postulaciones',
    Icono: IconoPersonas,
    activo: (r) => r.startsWith('/panel/postulaciones'),
  },
  {
    href: '/panel/equipo',
    texto: 'Agenda',
    Icono: IconoAgenda,
    activo: (r) => r.startsWith('/panel/equipo'),
  },
  {
    href: '/panel/bitacora',
    texto: 'Bitácora',
    Icono: IconoBitacora,
    activo: (r) => r.startsWith('/panel/bitacora'),
  },
  {
    href: '/panel/ajustes',
    texto: 'Ajustes',
    Icono: IconoAjustes,
    soloAdmin: true,
    activo: (r) => r.startsWith('/panel/ajustes'),
  },
]

/** Navegación del panel. En escritorio va en la barra lateral; en móvil, abajo. */
export function Navegacion({
  esAdmin,
  variante,
}: {
  esAdmin: boolean
  variante: 'lateral' | 'inferior'
}) {
  const ruta = usePathname()
  const items = ITEMS.filter((i) => !i.soloAdmin || esAdmin)

  if (variante === 'inferior') {
    return (
      <ul
        className="grid"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map(({ href, texto, Icono, activo }) => {
          const a = activo(ruta)
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={a ? 'page' : undefined}
                className={`flex min-w-0 flex-col items-center gap-0.5 px-0.5 py-2 text-[11px] font-semibold ${a ? 'text-anil' : 'text-mut'}`}
              >
                <Icono width={20} height={20} />
                {texto}
              </Link>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <ul className="space-y-0.5">
      {items.map(({ href, texto, Icono, activo }) => {
        const a = activo(ruta)
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={a ? 'page' : undefined}
              className={`flex items-center gap-2.5 rounded-control px-3 py-2 font-medium ${
                a ? 'bg-anil-l text-anil-d' : 'text-mut hover:bg-soft hover:text-ink'
              }`}
            >
              <Icono />
              {texto}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
