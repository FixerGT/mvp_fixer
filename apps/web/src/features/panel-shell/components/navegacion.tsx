'use client'

import { hoyEnGuatemala } from '@fixer/domain'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useMemo, useRef, useState, type ComponentType, type SVGProps } from 'react'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { useConsulta } from '@/shared/lib/repositorio'
import { contadoresNavegacion, insigniaNav } from '../model/contadores'
import {
  IconoAgenda,
  IconoAjustes,
  IconoAyuda,
  IconoBandeja,
  IconoBitacora,
  IconoCasa,
  IconoPersonas,
  IconoResumen,
} from './iconos'

interface Item {
  href: string
  texto: string
  Icono: ComponentType<SVGProps<SVGSVGElement>>
  soloAdmin?: boolean
  activo: (ruta: string) => boolean
  /** Ancla del recorrido en la barra inferior. */
  tourMovil?: string
}

interface Grupo {
  id: string
  titulo: string
  dataTour: string
  items: Item[]
}

const GRUPOS: Grupo[] = [
  {
    id: 'clientes',
    titulo: 'Clientes',
    dataTour: 'grupo-clientes',
    items: [
      {
        href: '/panel',
        texto: 'Solicitudes',
        Icono: IconoBandeja,
        tourMovil: 'nav-solicitudes-movil',
        activo: (r) => r === '/panel' || r.startsWith('/panel/solicitud'),
      },
      {
        href: '/panel/equipo',
        texto: 'Agenda',
        Icono: IconoAgenda,
        tourMovil: 'nav-agenda-movil',
        activo: (r) => r.startsWith('/panel/equipo'),
      },
      {
        href: '/panel/calendario',
        texto: 'Calendario',
        Icono: IconoAgenda,
        activo: (r) => r.startsWith('/panel/calendario'),
      },
      {
        href: '/panel/clientes',
        texto: 'Clientes',
        Icono: IconoCasa,
        activo: (r) => r.startsWith('/panel/clientes'),
      },
      {
        href: '/panel/conversaciones',
        texto: 'Conversaciones',
        Icono: IconoBandeja,
        activo: (r) => r.startsWith('/panel/conversaciones'),
      },
      {
        href: '/panel/quejas',
        texto: 'Quejas',
        Icono: IconoBandeja,
        activo: (r) => r.startsWith('/panel/quejas'),
      },
      {
        href: '/panel/facturas',
        texto: 'Facturas',
        Icono: IconoResumen,
        activo: (r) => r.startsWith('/panel/facturas'),
      },
      {
        href: '/panel/cobertura',
        texto: 'Cobertura',
        Icono: IconoCasa,
        activo: (r) => r.startsWith('/panel/cobertura'),
      },
      {
        href: '/panel/tarifario',
        texto: 'Tarifario',
        Icono: IconoAjustes,
        soloAdmin: true,
        activo: (r) => r.startsWith('/panel/tarifario'),
      },
    ],
  },
  {
    id: 'proveedores',
    titulo: 'Personal',
    dataTour: 'grupo-proveedores',
    items: [
      {
        href: '/panel/postulaciones',
        texto: 'Postulaciones',
        Icono: IconoPersonas,
        tourMovil: 'nav-postulaciones-movil',
        activo: (r) => r.startsWith('/panel/postulaciones'),
      },
      {
        href: '/panel/liquidaciones',
        texto: 'Liquidaciones',
        Icono: IconoResumen,
        soloAdmin: true,
        activo: (r) => r.startsWith('/panel/liquidaciones'),
      },
      {
        href: '/panel/proveedores',
        texto: 'Personal',
        Icono: IconoPersonas,
        tourMovil: 'nav-proveedores-movil',
        activo: (r) => r.startsWith('/panel/proveedores'),
      },
    ],
  },
  {
    id: 'general',
    titulo: 'General',
    dataTour: 'grupo-general',
    items: [
      {
        href: '/panel/resumen',
        texto: 'Resumen',
        Icono: IconoResumen,
        activo: (r) => r === '/panel/resumen',
      },
      {
        href: '/panel/reportes',
        texto: 'Reportes',
        Icono: IconoResumen,
        activo: (r) => r.startsWith('/panel/reportes'),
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
      {
        href: '/panel/ayuda',
        texto: 'Ayuda',
        Icono: IconoAyuda,
        activo: (r) => r.startsWith('/panel/ayuda'),
      },
    ],
  },
]

const PRINCIPALES_MOVIL = [
  '/panel',
  '/panel/equipo',
  '/panel/postulaciones',
  '/panel/proveedores',
] as const

function useContadoresNav() {
  const solicitudes = useConsulta('nav:solicitudes', (r) => r.listarSolicitudes())
  const postulaciones = useConsulta('nav:postulaciones', (r) => r.listarPostulaciones())
  const hoy = hoyEnGuatemala(useAhora())
  return useMemo(() => {
    if (!solicitudes || postulaciones === undefined) return null
    return contadoresNavegacion(solicitudes, postulaciones, hoy)
  }, [solicitudes, postulaciones, hoy])
}

/** Navegación del panel agrupada por Clientes, Personal y General. */
export function Navegacion({
  esAdmin,
  variante,
  colapsado = false,
}: {
  esAdmin: boolean
  variante: 'lateral' | 'inferior'
  colapsado?: boolean
}) {
  const ruta = usePathname()
  const contadores = useContadoresNav()
  const grupos = GRUPOS.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.soloAdmin || esAdmin),
  }))

  if (variante === 'inferior') {
    const items = grupos.flatMap((g) => g.items)
    return <NavegacionInferior key={ruta} items={items} ruta={ruta} contadores={contadores} />
  }

  return (
    <div className="space-y-4" data-tour="navegacion">
      {grupos.map((grupo) => (
        <section key={grupo.id} data-tour={grupo.dataTour} aria-labelledby={`nav-${grupo.id}`}>
          {!colapsado && (
            <h2
              id={`nav-${grupo.id}`}
              className="mb-1 px-2 text-[11px] font-semibold tracking-wide text-mut uppercase"
            >
              {grupo.titulo}
            </h2>
          )}
          <ul className="space-y-0.5">
            {grupo.items.map((item) => (
              <ItemLateral
                key={item.href}
                item={item}
                ruta={ruta}
                colapsado={colapsado}
                insignia={contadores ? insigniaNav(item.href, contadores) : 0}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function NavegacionInferior({
  items,
  ruta,
  contadores,
}: {
  items: Item[]
  ruta: string
  contadores: ReturnType<typeof useContadoresNav>
}) {
  const [masAbierto, setMasAbierto] = useState(false)
  const idHoja = useId()
  const btnMasRef = useRef<HTMLButtonElement>(null)
  const hojaRef = useRef<HTMLDivElement>(null)

  const visibles = items.filter((i) =>
    PRINCIPALES_MOVIL.includes(i.href as (typeof PRINCIPALES_MOVIL)[number]),
  )
  const enMas = items.filter(
    (i) => !PRINCIPALES_MOVIL.includes(i.href as (typeof PRINCIPALES_MOVIL)[number]),
  )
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
          <ItemInferior
            key={item.href}
            item={item}
            ruta={ruta}
            alNavegar={() => setMasAbierto(false)}
            insignia={contadores ? insigniaNav(item.href, contadores) : 0}
          />
        ))}
        <li>
          <button
            ref={btnMasRef}
            type="button"
            aria-expanded={masAbierto}
            aria-controls={idHoja}
            data-tour="nav-mas-movil"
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

function InsigniaContador({ n }: { n: number }) {
  if (n <= 0) return null
  return (
    <span className="ml-auto rounded-full bg-coral-d px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
      {n > 99 ? '99+' : n}
    </span>
  )
}

function ItemInferior({
  item,
  ruta,
  alNavegar,
  insignia,
}: {
  item: Item
  ruta: string
  alNavegar?: () => void
  insignia: number
}) {
  const a = item.activo(ruta)
  const { href, texto, Icono } = item
  return (
    <li>
      <Link
        href={href}
        onClick={alNavegar}
        aria-current={a ? 'page' : undefined}
        data-tour={item.tourMovil}
        className={`relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-[11px] font-semibold ${
          a ? 'text-anil' : 'text-mut'
        }`}
      >
        <span className="relative">
          <Icono width={20} height={20} />
          {insignia > 0 && (
            <span className="absolute -top-1 -right-2 flex min-w-[16px] items-center justify-center rounded-full bg-coral-d px-0.5 text-[9px] font-bold text-white">
              {insignia > 9 ? '9+' : insignia}
            </span>
          )}
        </span>
        <span className="truncate">{texto}</span>
      </Link>
    </li>
  )
}

function ItemLateral({
  item,
  ruta,
  colapsado,
  insignia,
}: {
  item: Item
  ruta: string
  colapsado: boolean
  insignia: number
}) {
  const a = item.activo(ruta)
  const { href, texto, Icono } = item
  return (
    <li>
      <Link
        href={href}
        aria-current={a ? 'page' : undefined}
        title={colapsado ? texto : undefined}
        className={`flex min-h-11 items-center gap-2.5 rounded-control py-2 font-medium ${
          colapsado ? 'justify-center px-2' : 'px-3'
        } ${a ? 'bg-anil-l text-anil-d' : 'text-mut hover:bg-soft hover:text-ink'}`}
      >
        <span className="relative shrink-0">
          <Icono />
          {colapsado && insignia > 0 && (
            <span className="absolute -top-1 -right-1 size-2 rounded-full bg-coral" aria-hidden />
          )}
        </span>
        {!colapsado && (
          <>
            <span className="truncate">{texto}</span>
            <InsigniaContador n={insignia} />
          </>
        )}
      </Link>
    </li>
  )
}