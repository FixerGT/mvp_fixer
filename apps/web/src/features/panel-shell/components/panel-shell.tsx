'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Suspense, useMemo, type ReactNode } from 'react'
import { PaletaComandos, usePaletaComandos } from '@/features/buscador/components/paleta-comandos'
import { lanzarRecorrido, useRecorridoInicial } from '@/features/recorrido/hooks/use-recorrido'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { AvisoDemo } from '@/shared/ui/aviso-demo'
import { Logo } from '@/shared/ui/logo'
import { AvisosProvider } from '../hooks/use-avisos'
import { PanelContexto, useUsuarioGuardado, type ContextoPanel } from '../hooks/use-panel'
import { elegirActor } from '../model/actor'
import { IconoAyuda, IconoBuscar } from './iconos'
import { Navegacion } from './navegacion'
import { MenuCuentaMovil } from './menu-cuenta-movil'
import { ReiniciarDemo } from './reiniciar-demo'
import { SelectorUsuario } from './selector-usuario'

/**
 * Marco del Panel de Fixer: barra lateral en escritorio, barra superior y
 * pestañas inferiores en móvil. Define con qué usuario se trabaja.
 */
export function PanelShell({ children }: { children: ReactNode }) {
  const enCliente = useEnCliente()
  const usuarios = useConsulta('usuarios', (r) => r.listarUsuarios())
  const guardado = useUsuarioGuardado()

  const ctx = useMemo<ContextoPanel | null>(() => {
    if (!usuarios) return null
    const actor = elegirActor(usuarios, guardado)
    return actor ? { actor, esAdmin: actor.tipo === 'admin', usuarios } : null
  }, [usuarios, guardado])

  const listo = enCliente && ctx
  const paleta = usePaletaComandos()
  const router = useRouter()
  useRecorridoInicial(!!listo)

  return (
    <AvisosProvider>
      <PanelContexto.Provider value={ctx}>
        <div className="min-h-dvh overflow-x-clip bg-bg font-ui text-[13.5px] leading-[1.45] text-ink lg:grid lg:h-dvh lg:grid-cols-[220px_minmax(0,1fr)] lg:overflow-hidden">
          <a
            href="#contenido"
            className="sr-only z-50 rounded-control bg-anil px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
          >
            Ir al contenido
          </a>

          <aside className="hidden flex-col gap-5 overflow-y-auto border-r border-line bg-white px-3 py-4 lg:flex">
            <Link
              href="/panel"
              className="flex items-center gap-2 rounded-control px-2 text-[15px]"
            >
              <Logo />
              <span className="font-semibold text-mut">Panel</span>
            </Link>
            <nav aria-label="Secciones del panel">
              <Suspense fallback={null}>
                <Navegacion esAdmin={!!ctx?.esAdmin} variante="lateral" />
              </Suspense>
            </nav>
            <div className="mt-auto space-y-3 border-t border-line pt-4">
              <div className="flex gap-1 px-1" data-tour="buscador">
                <button
                  type="button"
                  onClick={paleta.abrir}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-control border border-line bg-soft text-[12px] font-semibold text-mut hover:text-ink"
                >
                  <IconoBuscar width={16} height={16} />
                  Buscar
                  <kbd className="rounded bg-white px-1 text-[10px]">⌘K</kbd>
                </button>
                <Link
                  href="/panel/ayuda"
                  data-tour="ayuda"
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line bg-soft text-mut hover:text-ink"
                  aria-label="Ayuda"
                >
                  <IconoAyuda width={18} height={18} />
                </Link>
              </div>
              <AvisoDemo />
              {listo && <SelectorUsuario actor={ctx.actor} usuarios={ctx.usuarios} />}
              <div className="border-t border-line pt-3">
                <p className="mb-1 px-3 text-[12px] font-semibold text-mut">Demo</p>
                <ReiniciarDemo />
              </div>
            </div>
          </aside>

          <header className="sticky top-0 z-30 flex h-14 min-w-0 items-center gap-1.5 border-b border-line bg-white px-3 lg:hidden">
            <Link href="/panel" className="shrink-0 rounded-control">
              <Logo conNombre={false} titulo="Panel de Fixer" />
            </Link>
            <p className="min-w-0 flex-1" aria-hidden />
            <div className="flex shrink-0 items-center gap-1" data-tour="buscador">
              <button
                type="button"
                onClick={paleta.abrir}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line bg-soft"
                aria-label="Buscar"
              >
                <IconoBuscar width={18} height={18} />
              </button>
              <button
                type="button"
                onClick={() =>
                  lanzarRecorrido(
                    (ruta) => router.push(ruta),
                    typeof window !== 'undefined' ? window.location.pathname : '/panel',
                  )
                }
                className="flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line bg-soft"
                aria-label="Ver recorrido guiado"
                data-tour="ayuda"
              >
                <IconoAyuda width={18} height={18} />
              </button>
            </div>
            {listo && <MenuCuentaMovil actor={ctx.actor} usuarios={ctx.usuarios} />}
          </header>

          <main
            id="contenido"
            tabIndex={-1}
            className="min-w-0 pb-16 outline-none lg:h-dvh lg:overflow-y-auto lg:pb-0"
          >
            {children}
          </main>

          <nav
            aria-label="Secciones del panel"
            className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
          >
            <Suspense fallback={null}>
              <Navegacion esAdmin={!!ctx?.esAdmin} variante="inferior" />
            </Suspense>
          </nav>
        </div>
        {paleta.abierta && <PaletaComandos abierta cerrar={paleta.cerrar} />}
      </PanelContexto.Provider>
    </AvisosProvider>
  )
}
