'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState, type ComponentType, type SVGProps } from 'react'
import {
  IconoAgenda,
  IconoAjustes,
  IconoAyuda,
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
    href: '/panel/ayuda',
    texto: 'Ayuda',
    Icono: IconoAyuda,
    activo: (r) => r.startsWith('/panel/ayuda'),
  },
  {
    href: '/panel/ajustes',
    texto: 'Ajustes',
    Icono: IconoAjustes,
    soloAdmin: true,
    activo: (r) => r.startsWith('/panel/ajustes'),
  },
]

const PRINCIPALES_MOVIL = ['/panel/resumen', '/panel', '/panel/proveedores', '/panel/equipo'] as const

/** Navegación del panel. En escritorio va en la barra lateral; en móvil, 4 ítems + Más. */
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
    return <NavegacionInferior key={ruta} items={items} ruta={ruta} />
  }

  return (
    <ul className="space-y-0.5" data-tour="navegacion">
      {items.map((item) => (
        <ItemLateral key={item.href} item={item} ruta={ruta} />
      ))}
    </ul>
  )
}

function NavegacionInferior({ items, ruta }: { items: Item[]; ruta: string }) {
  const [masAbierto, setMasAbierto] = useState(false)
  const idHoja = useId()
  const btnMasRef = useRef<HTMLButtonElement>(null)
  const hojaRef = useRef<HTMLDivElement>(null)

  const visibles = items.filter((i) => PRINCIPALES_MOVIL.includes(i.href as (typeof PRINCIPALES_MOVIL)[number]))
  const enMas = items.filter((i) => !PRINCIPALES_MOVIL.includes(i.href as (typeof PRINCIPALES_MOVIL)[number]))
  const masActivo = enMas.some((i) => i.activo(ruta))

  useEffect(() => {
    if (!masAbierto) return
    const enTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setMasAbierto(false)
        btnMasRef.current?.focus()
      }
    }
    document.addEventListener('keydown', enTecla)
    const primer = hojaRef.current?.querySelector<HTMLElement>('a, button')
    primer?.focus()
    return () => document.removeEventListener('keydown', enTecla)
  }, [masAbierto])

  return (
    <>
      <ul className="grid grid-cols-5" data-tour="navegacion">
        {visibles.map((item) => (
          <ItemInferior key={item.href} item={item} ruta={ruta} alNavegar={() => setMasAbierto(false)} />
        ))}
        <li>
          <button
            ref={btnMasRef}
            type="button"
            aria-expanded={masAbierto}
            aria-controls={idHoja}
            onClick={() => setMasAbierto((v) => !v)}
            className={`flex min-h-11 w-full flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-[11px] font-semibold ${
              masActivo || masAbierto ? 'text-anil' : 'text-mut'
            }`}
          >
            <span className="flex size-5 items-center justify-center rounded-full border border-current text-[12px]">
              ···
            </span>
            Más
          </button>
        </li>
      </ul>
      {masAbierto && (
        <div
          className="fixed inset-0 z-40 bg-ink/30"
          onClick={() => {
            setMasAbierto(false)
            btnMasRef.current?.focus()
          }}
          aria-hidden
        />
      )}
      <div
        ref={hojaRef}
        id={idHoja}
        role="dialog"
        aria-modal="true"
        aria-label="Más secciones"
        aria-hidden={!masAbierto}
        hidden={!masAbierto}
        className="fixed inset-x-0 bottom-0 z-50 rounded-t-card border-t border-line bg-white px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+4.5rem)] shadow-2xl"
      >
        <ul className="grid gap-1">
          {enMas.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => setMasAbierto(false)}
                className={`flex min-h-11 items-center gap-3 rounded-control px-3 font-semibold ${
                  item.activo(ruta) ? 'bg-anil-l text-anil-d' : 'text-ink hover:bg-soft'
                }`}
              >
                <item.Icono width={20} height={20} />
                {item.texto}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

function ItemInferior({
  item,
  ruta,
  alNavegar,
}: {
  item: Item
  ruta: string
  alNavegar?: () => void
}) {
  const a = item.activo(ruta)
  const { href, texto, Icono } = item
  return (
    <li>
      <Link
        href={href}
        onClick={alNavegar}
        aria-current={a ? 'page' : undefined}
        className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-[11px] font-semibold ${
          a ? 'text-anil' : 'text-mut'
        }`}
      >
        <Icono width={20} height={20} />
        <span className="truncate">{texto}</span>
      </Link>
    </li>
  )
}

function ItemLateral({ item, ruta }: { item: Item; ruta: string }) {
  const a = item.activo(ruta)
  const { href, texto, Icono } = item
  return (
    <li>
      <Link
        href={href}
        aria-current={a ? 'page' : undefined}
        className={`flex min-h-11 items-center gap-2.5 rounded-control px-3 py-2 font-medium ${
          a ? 'bg-anil-l text-anil-d' : 'text-mut hover:bg-soft hover:text-ink'
        }`}
      >
        <Icono />
        {texto}
      </Link>
    </li>
  )
}