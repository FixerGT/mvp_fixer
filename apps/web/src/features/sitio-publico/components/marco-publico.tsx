import Link from 'next/link'
import type { ReactNode } from 'react'
import { Logo } from '@/shared/ui/logo'
import { claseBoton } from '@/shared/ui/boton'
import { PAGINAS_PUBLICAS } from '@/shared/seo/sitio'

const MENU = PAGINAS_PUBLICAS.filter((p) => ['/precios', '/preguntas', '/garantia', '/nosotros'].includes(p.ruta))

/** Marco de las páginas informativas: encabezado con menú, contenido y pie con todos los enlaces. */
export function MarcoPublico({ titulo, intro, children }: { titulo: string; intro?: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg font-body text-ink">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-control focus:bg-white focus:px-4 focus:py-2">
        Ir al contenido
      </a>
      <header className="mx-auto flex max-w-[1000px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 md:px-8">
        <Link href="/" aria-label="Fixer, inicio" className="rounded-lg text-2xl">
          <Logo />
        </Link>
        <nav aria-label="Principal" className="order-3 w-full md:order-none md:w-auto">
          <ul className="flex flex-wrap gap-x-5 font-semibold">
            {MENU.map((p) => (
              <li key={p.ruta}>
                <Link href={p.ruta} className="inline-flex min-h-11 items-center rounded hover:text-anil">
                  {p.titulo}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link href="/solicitar" className={claseBoton('principal', 'min-h-11')}>
          Pedir limpieza
        </Link>
      </header>
      <main id="contenido" className="mx-auto max-w-[1000px] px-4 pb-20 pt-8 md:px-8 md:pt-12">
        <h1 className="font-head text-[clamp(2rem,6vw,3.25rem)] font-bold leading-tight">{titulo}</h1>
        {intro && <p className="mt-3 max-w-2xl text-lg text-mut">{intro}</p>}
        <div className="mt-8 grid gap-8">{children}</div>
      </main>
      <footer className="border-t border-line bg-white">
        <nav aria-label="Pie" className="mx-auto max-w-[1000px] px-4 py-8 md:px-8">
          <ul className="flex flex-wrap gap-x-6 font-semibold">
            {PAGINAS_PUBLICAS.filter((p) => p.ruta !== '/').map((p) => (
              <li key={p.ruta}>
                <Link href={p.ruta} className="inline-flex min-h-11 items-center rounded hover:text-anil">
                  {p.titulo}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-mut">Fixer · Manos Expertas, S.A. · atencion@fixer.gt</p>
        </nav>
      </footer>
    </div>
  )
}

export function Bloque({ titulo, children, id }: { titulo: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} aria-labelledby={`${id ?? titulo}-t`}>
      <h2 id={`${id ?? titulo}-t`} className="font-head text-2xl font-bold">
        {titulo}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function Lista({ items }: { items: readonly string[] }) {
  return (
    <ul className="grid list-disc gap-2 pl-5 text-[17px] marker:text-anil">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  )
}
