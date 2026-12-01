import { CONFIANZA } from '../content/textos'

/** Datos reales de confianza, como cifras grandes y cortas. */
export function Confianza() {
  return (
    <section aria-labelledby="confianza-titulo" className="py-24 md:py-36">
      <div className="mx-auto max-w-[1200px] px-4 md:px-8">
        <h2 id="confianza-titulo" className="max-w-[14ch] text-[clamp(2.25rem,6vw,4.5rem)] text-ink">
          {CONFIANZA.titulo}
        </h2>
        <dl className="mt-14 grid gap-x-10 sm:grid-cols-2 md:mt-20 lg:grid-cols-3">
          {CONFIANZA.datos.map((d) => (
            <div key={d.cifra} className="flex flex-col gap-3 border-t-2 border-ink/10 py-6 md:py-10">
              <dt className="font-head text-[clamp(2.75rem,8vw,5.25rem)] leading-[0.9] font-extrabold tracking-[-0.04em] text-anil">
                {d.cifra}
              </dt>
              <dd className="max-w-[26ch] text-lg text-mut">{d.texto}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
