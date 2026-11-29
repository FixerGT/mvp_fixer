import { CONFIANZA } from '../content/textos'

/** Verificación y reglas claras para quien pide limpieza. */
export function Confianza() {
  return (
    <section id="confianza" aria-labelledby="confianza-titulo" className="py-24 md:py-32">
      <div className="mx-auto max-w-[1200px] px-4 md:px-8">
        <h2
          id="confianza-titulo"
          className="max-w-[16ch] text-[clamp(2.25rem,6vw,4.5rem)] text-ink"
        >
          {CONFIANZA.titulo}
        </h2>
        <ul className="mt-12 grid gap-6 md:mt-16 md:grid-cols-3 md:gap-8">
          {CONFIANZA.puntos.map((p) => (
            <li key={p.titulo} className="rounded-card border border-line bg-white p-6">
              <h3 className="font-head text-xl font-bold text-anil">{p.titulo}</h3>
              <p className="mt-3 max-w-[34ch] text-mut">{p.texto}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-16 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {CONFIANZA.reglas.map((d) => (
            <div key={d.cifra} className="flex flex-col gap-3 border-t-2 border-ink/10 py-6 md:py-8">
              <dt className="font-head text-[clamp(2rem,6vw,3.5rem)] leading-[0.95] font-extrabold tracking-[-0.04em] text-anil">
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