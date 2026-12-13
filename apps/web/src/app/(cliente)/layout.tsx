import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense, type ReactNode } from 'react'
import { AvisoEntrada } from '@/features/acceso/components/aviso-entrada'
import { ProtegerCliente } from '@/features/acceso/components/proteger-cliente'
import { MenuCliente } from '@/features/cuenta/components/menu-cliente'
import { ArranqueGuia } from '@/features/recorrido/components/arranque-guia'
import { BotonAyuda } from '@/features/recorrido/components/boton-ayuda'
import { Logo } from '@/shared/ui/logo'

/** Lo del cliente es privado: no se indexa. */
export const metadata: Metadata = { robots: { index: false, follow: false } }

/** Barra simple de las pantallas del cliente. */
export default function LayoutCliente({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg font-ui print:bg-white">
      <header className="sticky top-0 z-30 border-b border-line print:hidden bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4">
          <Link
            href="/"
            aria-label="Fixer, ir al inicio"
            className="inline-flex min-h-11 items-center text-lg"
          >
            {/* En teléfonos angostos solo la casa: deja lugar a los avisos y al menú. */}
            <span className="min-[400px]:hidden">
              <Logo conNombre={false} />
            </span>
            <span className="hidden min-[400px]:inline">
              <Logo />
            </span>
          </Link>
          <div className="flex items-center gap-1">
            <BotonAyuda puerta="cliente" />
            <Suspense fallback={null}>
              <MenuCliente />
            </Suspense>
          </div>
          <Suspense fallback={null}>
            <ArranqueGuia puerta="cliente" />
          </Suspense>
        </div>
      </header>
      <div className="print:hidden">
        <Suspense fallback={null}>
          <AvisoEntrada />
        </Suspense>
      </div>
      <Suspense
        fallback={
          <div className="grid min-h-[40vh] place-items-center text-mut" aria-busy="true">
            <p>Cargando…</p>
          </div>
        }
      >
        <ProtegerCliente>{children}</ProtegerCliente>
      </Suspense>
    </div>
  )
}
