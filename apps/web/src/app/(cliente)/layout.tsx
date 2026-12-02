import Link from 'next/link'
import { Suspense, type ReactNode } from 'react'
import { AvisoEntrada } from '@/features/acceso/components/aviso-entrada'
import { ProtegerCliente } from '@/features/acceso/components/proteger-cliente'
import { MenuCliente } from '@/features/cuenta/components/menu-cliente'
import { Logo } from '@/shared/ui/logo'

/** Barra simple de las pantallas del cliente. */
export default function LayoutCliente({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg font-ui print:bg-white">
      <header className="sticky top-0 z-30 border-b print:hidden border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4">
          <Link
            href="/"
            aria-label="Fixer, ir al inicio"
            className="inline-flex min-h-11 items-center text-lg"
          >
            <Logo />
          </Link>
          <Suspense fallback={null}>
            <MenuCliente />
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
