'use client'

import { usePathname, useRouter } from 'next/navigation'
import type { Actor, UsuarioInterno } from '@fixer/domain'
import type { usePaletaComandos } from '@/features/buscador/components/paleta-comandos'
import { lanzarRecorrido } from '@/features/recorrido/hooks/use-recorrido'
import Link from 'next/link'
import { AvisoDemo } from '@/shared/ui/aviso-demo'
import { Logo } from '@/shared/ui/logo'
import { claseAcentoBorde, metaSeccion } from '../model/rutas-panel'
import { CampanaNotificaciones } from './campana-notificaciones'
import { IconoAyuda, IconoBuscar } from './iconos'
import { MenuUsuario } from './menu-usuario'

export function BarraSuperior({
  actor,
  usuarios,
  paleta,
}: {
  actor: Actor
  usuarios: UsuarioInterno[]
  paleta: ReturnType<typeof usePaletaComandos>
}) {
  const ruta = usePathname()
  const router = useRouter()
  const { titulo, migas, acento } = metaSeccion(ruta)
  const borde = claseAcentoBorde(acento)

  return (
    <header
      data-tour="barra-superior"
      className={`sticky top-0 z-30 flex h-14 min-w-0 shrink-0 items-center gap-2 border-b border-line bg-white px-3 lg:h-16 lg:border-t-2 lg:px-4 ${borde}`}
    >
      <Link href="/panel" className="shrink-0 rounded-control lg:hidden" aria-label="Fixer panel">
        <Logo conNombre={false} titulo="Panel de Fixer" />
      </Link>
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-ui text-[15px] font-semibold tracking-normal text-ink sm:text-[16px] lg:text-[18px]">
          {titulo}
        </h1>
        <nav aria-label="Ubicación" className="hidden lg:block">
          <ol className="flex flex-wrap items-center gap-1 text-[12px] text-mut">
            {migas.map((m, i) => (
              <li key={`${m.texto}-${i}`} className="flex items-center gap-1">
                {i > 0 && <span aria-hidden>/</span>}
                <span className={i === migas.length - 1 ? 'font-semibold text-ink' : ''}>
                  {m.texto}
                </span>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      {/* AvisoDemo ya trae inline-flex: el envoltorio lo oculta en móvil sin pelear clases. */}
      <span className="hidden shrink-0 lg:block">
        <AvisoDemo className="px-2 py-0.5 text-[11px]" />
      </span>

      <div className="flex shrink-0 items-center gap-1">
        <div data-tour="buscador" className="hidden min-w-0 sm:block">
          <button
            type="button"
            onClick={paleta.abrir}
            className="flex min-h-11 w-[min(220px,28vw)] items-center gap-2 rounded-control border border-line bg-soft px-3 text-left text-[13px] text-mut hover:bg-white hover:text-ink"
          >
            <IconoBuscar width={16} height={16} />
            <span className="truncate">Buscar…</span>
            <kbd className="ml-auto hidden rounded bg-white px-1 text-[10px] lg:inline">⌘K</kbd>
          </button>
        </div>
        <button
          type="button"
          onClick={paleta.abrir}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line bg-soft sm:hidden"
          aria-label="Buscar"
          data-tour="buscador"
        >
          <IconoBuscar width={18} height={18} />
        </button>
        <CampanaNotificaciones />
        <button
          type="button"
          onClick={() => lanzarRecorrido((r) => router.push(r))}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line bg-soft text-mut hover:text-ink"
          aria-label="Ver recorrido guiado"
          data-tour="boton-recorrido"
        >
          <IconoAyuda width={18} height={18} />
        </button>
        <MenuUsuario actor={actor} usuarios={usuarios} />
      </div>
    </header>
  )
}