import Link from 'next/link'
import { Logo } from '@/shared/ui/logo'

/** Página simple para términos y privacidad mientras FIXO revisa la versión final. */
export function PaginaLegal({ titulo, puntos }: { titulo: string; puntos: string[] }) {
  return (
    <div className="min-h-dvh bg-bg font-body">
      <header className="mx-auto flex h-16 max-w-[760px] items-center px-4 md:h-20 md:px-8">
        <Link href="/" aria-label="Fixer, inicio" className="rounded-lg text-2xl">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto max-w-[760px] px-4 pt-10 pb-24 md:px-8 md:pt-16">
        <h1 className="text-[clamp(2.5rem,7vw,4rem)] text-ink">{titulo}</h1>
        <p className="mt-5 inline-flex rounded-full bg-sol-l px-4 py-1.5 font-semibold text-sol-d">
          Versión en revisión con FIXO.
        </p>
        <ul className="mt-10 flex list-disc flex-col gap-4 pl-5 text-lg text-mut marker:text-anil">
          {puntos.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <Link href="/" className="mt-12 inline-flex min-h-11 items-center font-bold text-anil underline underline-offset-4">
          Volver al inicio
        </Link>
      </main>
    </div>
  )
}
