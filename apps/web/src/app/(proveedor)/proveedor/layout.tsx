import Link from 'next/link'
import { Suspense, type ReactNode } from 'react'
import { ProtegerProveedor } from '@/features/acceso/components/proteger-proveedor'
import { MensajesPersonal } from '@/features/chat/components/menu-mensajes'
import { BotonInstalar } from '@/features/pwa/components/boton-instalar'
import { RUTAS } from '@/shared/lib/rutas'
import { Logo } from '@/shared/ui/logo'

export default function LayoutProveedor({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg font-ui">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-md items-center justify-between px-4 lg:max-w-5xl">
          <Link href="/proveedor" aria-label="Fixer proveedor" className="inline-flex min-h-11 items-center text-lg">
            <Logo />
          </Link>
          <MensajesPersonal />
        </div>
        <nav aria-label="Secciones" className="mx-auto flex max-w-md gap-1 px-4 pb-2 lg:max-w-5xl">
          <Link
            href={RUTAS.personal}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-[14px] font-semibold text-anil hover:bg-anil-l"
          >
            Mis servicios
          </Link>
          <Link
            href={RUTAS.agendaPersonal}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-[14px] font-semibold text-anil hover:bg-anil-l"
          >
            Agenda
          </Link>
          <Link
            href={RUTAS.trabajosCerca}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-[14px] font-semibold text-anil hover:bg-anil-l"
          >
            Trabajos cerca
          </Link>
        </nav>
      </header>
      <Suspense
        fallback={
          <div className="grid min-h-[40vh] place-items-center text-mut">
            <p>Cargando…</p>
          </div>
        }
      >
        <ProtegerProveedor>
          <main id="contenido" className="mx-auto max-w-md px-4 py-6 lg:max-w-5xl">
            {children}
            <BotonInstalar className="mt-8" />
          </main>
        </ProtegerProveedor>
      </Suspense>
    </div>
  )
}