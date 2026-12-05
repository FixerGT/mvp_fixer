import Link from 'next/link'
import type { DocumentoLegal } from '../content/tipos'
import { TextoLegal } from './texto-legal'
import { Logo } from '@/shared/ui/logo'

export function DocumentoLegal({ doc }: { doc: DocumentoLegal }) {
  return (
    <div className="min-h-dvh bg-bg font-body">
      <header className="mx-auto flex h-16 max-w-[1120px] items-center border-b border-line/70 px-4 md:h-20 md:px-8">
        <Link href="/" aria-label="Fixer, inicio" className="rounded-lg text-2xl">
          <Logo />
        </Link>
      </header>
      <div className="mx-auto grid max-w-[1120px] gap-10 px-4 py-10 md:grid-cols-[220px_minmax(0,1fr)] md:gap-16 md:px-8 md:py-16">
        <aside className="hidden md:block">
          <nav aria-label="Índice" className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto">
            <p className="font-ui text-sm font-bold text-mut">Contenido</p>
            <ol className="mt-4 flex flex-col gap-2 border-l border-line pl-4 text-sm">
              {doc.secciones.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="block rounded py-1 text-ink/80 hover:text-anil">
                    {s.titulo}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>
        <main className="min-w-0 max-w-[72ch]">
          <h1 className="font-head text-[clamp(2rem,5vw,3rem)] leading-tight text-ink">{doc.titulo}</h1>
          <p className="mt-4 text-mut">
            Última actualización: <time>{doc.fechaActualizacion}</time>
          </p>
          {doc.introduccion && (
            <p className="mt-8 text-lg leading-relaxed text-ink">
              <TextoLegal texto={doc.introduccion} />
            </p>
          )}
          <div className="mt-12 flex flex-col gap-12">
            {doc.secciones.map((s) => (
              <section key={s.id} id={s.id} className="scroll-mt-24">
                <h2 className="font-head text-2xl text-ink">{s.titulo}</h2>
                <div className="mt-4 flex flex-col gap-4 text-lg leading-[1.65] text-ink/95">
                  {s.bloques.map((b, i) =>
                    b.tipo === 'p' ? (
                      <p key={i}>
                        <TextoLegal texto={b.texto} />
                      </p>
                    ) : (
                      <ul key={i} className="list-disc space-y-2 pl-5 marker:text-anil">
                        {b.items.map((item) => (
                          <li key={item}>
                            <TextoLegal texto={item} />
                          </li>
                        ))}
                      </ul>
                    ),
                  )}
                </div>
              </section>
            ))}
          </div>
          <Link href="/" className="mt-16 inline-flex min-h-11 items-center font-bold text-anil underline underline-offset-4">
            Volver al inicio
          </Link>
        </main>
      </div>
    </div>
  )
}