import Link from 'next/link'
import { Suspense, type ReactNode } from 'react'
import { ProtegerProveedor } from '@/features/acceso/components/proteger-proveedor'
import { MenuPersonal } from '@/features/cuenta/components/menu-personal'
import { ArranqueGuia } from '@/features/recorrido/components/arranque-guia'
import { BotonAyuda } from '@/features/recorrido/components/boton-ayuda'
import { MensajesPersonal } from '@/features/chat/components/menu-mensajes'
import { BotonInstalar } from '@/features/pwa/components/boton-instalar'
import { RUTAS } from '@/shared/lib/rutas'
import { Logo } from '@/shared/ui/logo'

const ENLACES = [
  { href: RUTAS.personal, texto: 'Mis servicios' },
  { href: RUTAS.agendaPersonal, texto: 'Agenda' },
  { href: RUTAS.trabajosCerca, texto: 'Trabajos cerca' },
] as const

function Enlaces() {
  return (
    <>
      {ENLACES.map((e) => (
        <Link
          key={e.href}
          href={e.href}
          className="inline-flex min-h-11 items-center rounded-full px-3 text-[14px] font-semibold text-anil hover:bg-anil-l"
        >
          {e.texto}
        </Link>
      ))}
    </>
  )
}

export default function LayoutProveedor({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg font-ui">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-md items-center justify-between gap-3 px-4 lg:h-16 lg:max-w-5xl">
          <Link href="/proveedor" aria-label="Fixer, mis servicios" className="inline-flex min-h-11 items-center text-lg">
            <Logo />
          </Link>
          <nav aria-label="Secciones" data-tour="nav-personal" className="hidden items-center gap-1 lg:flex">
            <Enlaces />
          </nav>
          <div className="flex shrink-0 items-center gap-1">
            <MensajesPersonal />
            <BotonAyuda puerta="proveedor" />
            <Suspense fallback={null}>
              <MenuPersonal />
            </Suspense>
          </div>
        </div>
        <nav aria-label="Secciones" data-tour="nav-personal-movil" className="mx-auto flex max-w-md gap-1 px-4 pb-2 lg:hidden">
          <Enlaces />
        </nav>
      </header>
      <Suspense
        fallback={
          <div className="grid min-h-[40vh] place-items-center text-mut">
            <p>Cargando…</p>
          </div>
        }
      >
        <ArranqueGuia puerta="proveedor" />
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