import { PREGUNTAS } from '../content/textos'

/** Preguntas frecuentes con <details>: funcionan sin JavaScript. */
export function Preguntas() {
  return (
    <section id="preguntas" aria-labelledby="preguntas-titulo" className="py-24 md:py-36">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 md:grid-cols-[0.8fr_1.2fr] md:gap-16 md:px-8">
        <h2 id="preguntas-titulo" className="text-[clamp(2.25rem,6vw,4.5rem)] text-ink md:sticky md:top-32 md:self-start">
          {PREGUNTAS.titulo}
        </h2>
        <div className="border-t-2 border-ink/10">
          {PREGUNTAS.lista.map((q) => (
            <details key={q.p} className="pregunta group border-b-2 border-ink/10">
              <summary className="flex cursor-pointer items-center justify-between gap-6 rounded-lg py-6 font-head text-xl font-bold text-ink md:text-2xl">
                {q.p}
                <span
                  aria-hidden
                  className="pregunta-signo grid h-10 w-10 shrink-0 place-items-center rounded-full bg-anil-l text-anil transition-[transform,background-color,color] duration-300"
                >
                  <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    <path d="M8 2.5v11M2.5 8h11" />
                  </svg>
                </span>
              </summary>
              <p className="max-w-[56ch] pb-7 text-lg text-mut">{q.r}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
