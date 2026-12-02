import Link from 'next/link'
import { claseBoton } from '@/shared/ui/boton'
import { ENLACES, QUE_ES_FIXER } from '../content/textos'

/** Qué es Fixer: en qué ayudamos, nuestros valores y a quién le abrimos oportunidades. */
export function QueEsFixer() {
  return (
    <section id="que-es-fixer" aria-labelledby="que-es-fixer-titulo" className="py-24 md:py-36">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 md:grid-cols-[0.8fr_1.2fr] md:gap-16 md:px-8">
        <h2 id="que-es-fixer-titulo" className="max-w-[12ch] text-[clamp(2.25rem,6vw,4.5rem)] text-ink">
          {QUE_ES_FIXER.titulo}
        </h2>
        <div>
          <p className="max-w-[40ch] text-xl text-ink md:text-2xl">{QUE_ES_FIXER.descripcion}</p>
          <ul className="mt-8 flex flex-wrap gap-3" aria-label="Nuestros valores">
            {QUE_ES_FIXER.valores.map((v) => (
              <li key={v} className="rounded-full bg-anil-l px-4 py-2 font-semibold text-anil-d">
                {v}
              </li>
            ))}
          </ul>
          <p className="mt-8 max-w-[44ch] text-lg text-mut">{QUE_ES_FIXER.inclusion}</p>
          <Link href={ENLACES.trabaja} className={claseBoton('secundario', 'mt-6 inline-flex')}>
            {QUE_ES_FIXER.enlace}
          </Link>
        </div>
      </div>
    </section>
  )
}
