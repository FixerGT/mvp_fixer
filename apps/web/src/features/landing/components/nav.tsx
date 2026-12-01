import Link from 'next/link'
import { Logo } from '@/shared/ui/logo'
import { NAV } from '../content/textos'
import { BotonesAcceso } from './botones-cuenta'

/** Barra superior. En móvil los botones viven en la barra fija de abajo. */
export function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/95 supports-[backdrop-filter]:bg-bg/85 supports-[backdrop-filter]:backdrop-blur-md">
      <nav
        aria-label="Principal"
        className="mx-auto flex h-16 max-w-[1200px] items-center gap-4 px-4 md:h-20 md:px-8"
      >
        <Link
          href="/"
          aria-label="Fixer, inicio"
          className="mr-auto inline-flex min-h-11 shrink-0 items-center rounded-lg text-[20px] md:text-2xl"
        >
          <Logo />
        </Link>
        <ul className="flex min-w-0 items-center text-[14px] whitespace-nowrap min-[400px]:text-[15px] md:text-base">
          {NAV.map((n) => (
            <li key={n.href} className={n.href === '#oficios' ? 'hidden lg:block' : undefined}>
              <a
                href={n.href}
                className="flex min-h-11 items-center rounded-full px-2 font-semibold text-ink/80 transition-colors hover:bg-anil-l hover:text-anil md:px-4"
              >
                {n.texto}
              </a>
            </li>
          ))}
        </ul>
        <div className="hidden items-center gap-3 md:flex lg:ml-4">
          <BotonesAcceso lugar="nav" />
        </div>
      </nav>
    </header>
  )
}
