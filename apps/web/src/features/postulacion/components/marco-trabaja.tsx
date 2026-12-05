import Link from 'next/link'
import { Pie } from '@/features/landing/components/pie'
import { Logo } from '@/shared/ui/logo'

/** Encabezado y pie alineados con la landing y las páginas legales. */
export function MarcoTrabaja({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg font-body">
      <header className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 border-b border-line/70 px-4 md:h-20 md:px-8">
        <Link href="/" aria-label="Fixer, inicio" className="rounded-lg text-2xl">
          <Logo />
        </Link>
        <Link
          href="/"
          className="hidden min-h-11 items-center rounded text-sm font-bold text-anil underline underline-offset-4 sm:inline-flex"
        >
          Volver al inicio
        </Link>
      </header>
      {children}
      <Pie />
    </div>
  )
}