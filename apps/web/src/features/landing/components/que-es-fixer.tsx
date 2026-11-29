import Link from 'next/link'
import { claseBoton } from '@/shared/ui/boton'
import { ENLACES, QUE_ES_FIXER } from '../content/textos'

/** Resumen de qué es Fixer, cómo funciona y la oportunidad inclusiva. */
export function QueEsFixer() {
  return (
    <section
      id="que-es-fixer"
      aria-labelledby="que-es-fixer-titulo"
      className="border-y border-line/80 bg-white py-20 md:py-28"
    >
      <div className="mx-auto max-w-[1200px] px-4 md:px-8">
        <h2 id="que-es-fixer-titulo" className="max-w-[16ch] text-[clamp(2rem,5vw,3.25rem)] text-ink">
          {QUE_ES_FIXER.titulo}
        </h2>
        <p className="mt-5 max-w-[42ch] text-lg text-mut">{QUE_ES_FIXER.descripcion}</p>

        <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {QUE_ES_FIXER.pasos.map((paso, i) => (
            <li key={paso.titulo} className="rounded-card border border-line bg-bg p-5">
              <span className="font-head text-3xl text-anil" aria-hidden>
                {i + 1}
              </span>
              <h3 className="mt-2 font-ui text-lg font-bold text-ink">{paso.titulo}</h3>
              <p className="mt-2 text-mut">{paso.texto}</p>
            </li>
          ))}
        </ol>

        <ul className="mt-12 flex flex-wrap gap-3">
          {QUE_ES_FIXER.valores.map((v) => (
            <li
              key={v}
              className="rounded-full border border-anil/25 bg-anil-l px-4 py-2 text-sm font-semibold text-anil-d"
            >
              {v}
            </li>
          ))}
        </ul>

        <p className="mt-10 max-w-[48ch] text-lg text-ink">{QUE_ES_FIXER.inclusion}</p>
        <Link href={ENLACES.trabaja} className={claseBoton('secundario', 'mt-6 inline-flex')}>
          Trabaja con Fixer
        </Link>
      </div>
    </section>
  )
}