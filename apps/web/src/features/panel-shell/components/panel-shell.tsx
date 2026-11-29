'use client'

import Link from 'next/link'
import { Suspense, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { PaletaComandos, usePaletaComandos } from '@/features/buscador/components/paleta-comandos'
import { useRecorridoInicial } from '@/features/recorrido/hooks/use-recorrido'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { Logo } from '@/shared/ui/logo'
import { AvisosProvider } from '../hooks/use-avisos'
import { PanelContexto, useUsuarioGuardado, type ContextoPanel } from '../hooks/use-panel'
import { elegirActor } from '../model/actor'
import { BarraSuperior } from './barra-superior'
import { IconoPanelColapsar, IconoPanelExpandir } from './iconos'
import { Navegacion } from './navegacion'

const CLAVE_COLAPSADO = 'fixer-panel-sidebar'
const EVENTO_COLAPSADO = 'fixer-panel-sidebar'

function leerColapsado(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_COLAPSADO) === '1'
  } catch {
    return false
  }
}

function suscribirColapsado(cb: () => void) {
  const h = () => cb()
  window.addEventListener(EVENTO_COLAPSADO, h)
  window.addEventListener('storage', h)
  return () => {
    window.removeEventListener(EVENTO_COLAPSADO, h)
    window.removeEventListener('storage', h)
  }
}

function alternarColapsado() {
  const next = !leerColapsado()
  try {
    window.localStorage.setItem(CLAVE_COLAPSADO, next ? '1' : '0')
  } catch {
    /* sin almacenamiento */
  }
  window.dispatchEvent(new Event(EVENTO_COLAPSADO))
}

function useSidebarColapsado() {
  return useSyncExternalStore(suscribirColapsado, leerColapsado, () => false)
}

/**
 * Marco del panel en L: lateral fija, barra superior y contenido con scroll interno.
 */
export function PanelShell({ children }: { children: ReactNode }) {
  const enCliente = useEnCliente()
  const usuarios = useConsulta('usuarios', (r) => r.listarUsuarios())
  const guardado = useUsuarioGuardado()
  const colapsado = useSidebarColapsado()

  const ctx = useMemo<ContextoPanel | null>(() => {
    if (!usuarios) return null
    const actor = elegirActor(usuarios, guardado)
    return actor ? { actor, esAdmin: actor.tipo === 'admin', usuarios } : null
  }, [usuarios, guardado])

  const listo = enCliente && ctx
  const paleta = usePaletaComandos()
  useRecorridoInicial(!!listo)

  const anchoLateral = colapsado ? 'w-[60px]' : 'w-[240px]'

  return (
    <AvisosProvider>
      <PanelContexto.Provider value={ctx}>
        <div className="min-h-dvh overflow-x-clip bg-bg font-ui text-[13.5px] leading-[1.45] text-ink lg:flex lg:h-dvh lg:overflow-hidden">
          <a
            href="#contenido"
            className="sr-only z-50 rounded-control bg-anil px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
          >
            Ir al contenido
          </a>

          <aside
            className={`hidden shrink-0 flex-col border-r border-line bg-white py-4 lg:flex ${anchoLateral} ${
              colapsado ? 'px-1.5' : 'px-3'
            }`}
          >
            <Link
              href="/panel"
              className={`mb-4 flex items-center gap-2 rounded-control text-[15px] ${
                colapsado ? 'justify-center px-1 py-1' : 'px-2'
              }`}
            >
              <Logo conNombre={!colapsado} />
            </Link>
            <nav aria-label="Secciones del panel" className="min-h-0 flex-1 overflow-y-auto">
              <Suspense fallback={null}>
                <Navegacion esAdmin={!!ctx?.esAdmin} variante="lateral" colapsado={colapsado} />
              </Suspense>
            </nav>
            <button
              type="button"
              onClick={alternarColapsado}
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-control border border-line bg-soft text-mut hover:text-ink"
              aria-label={colapsado ? 'Expandir menú lateral' : 'Contraer menú lateral'}
            >
              {colapsado ? <IconoPanelExpandir /> : <IconoPanelColapsar />}
              {!colapsado && <span className="text-[12px] font-semibold">Contraer</span>}
            </button>
          </aside>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:h-dvh">
            {listo && (
              <BarraSuperior actor={ctx.actor} usuarios={ctx.usuarios} paleta={paleta} />
            )}
            {!listo && (
              <header className="flex h-14 shrink-0 items-center border-b border-line bg-white px-3 lg:hidden">
                <Link href="/panel" className="shrink-0 rounded-control">
                  <Logo conNombre={false} titulo="Panel de Fixer" />
                </Link>
              </header>
            )}

            <main
              id="contenido"
              tabIndex={-1}
              className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden pb-[calc(3.5rem+env(safe-area-inset-bottom))] outline-none lg:pb-0"
            >
              {children}
            </main>
          </div>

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