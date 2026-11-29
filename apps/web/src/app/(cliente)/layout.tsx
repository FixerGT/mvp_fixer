import Link from 'next/link'
import type { ReactNode } from 'react'
import { EnlaceCuenta } from '@/features/cuenta/components/enlace-cuenta'
import { AvisoDemo } from '@/shared/ui/aviso-demo'
import { Logo } from '@/shared/ui/logo'

/** Barra simple de las pantallas del cliente: marca, aviso de datos de ejemplo y su cuenta. */
export default function LayoutCliente({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg font-ui">
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-4">
          <Link
            href="/"
            aria-label="Fixer, ir al inicio"
            className="inline-flex min-h-11 items-center text-lg"
          >
            <Logo />
          </Link>
          <div className="flex items-center gap-1 sm:gap-3">
            <AvisoDemo />
            <EnlaceCuenta />
          </div>
        </div>
      </header>
      {children}
    </div>
  )
}
