import { EQUIPO } from '../content/textos'
import { EquipoFixer } from './ilustraciones/equipo-fixer'

/** "Detrás hay un equipo": personas fijas a la izquierda; textos a la derecha. */
export function Equipo() {
  return (
    <section aria-labelledby="equipo-titulo" className="bg-ink py-24 text-white md:py-36">
      <div className="mx-auto grid max-w-[1200px] items-start gap-12 px-4 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-16 md:px-8 lg:gap-20">
        <div className="bg-ink md:sticky md:top-32 md:self-start">
          <EquipoFixer className="h-auto w-[220px] md:w-[280px]" />
        </div>
        <div className="min-w-0">
          <h2
            id="equipo-titulo"
            className="font-head text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.05] tracking-[-0.03em]"
          >
            {EQUIPO.titulo}
          </h2>
          <p className="mt-5 max-w-[36ch] text-lg text-white/75 md:text-xl">{EQUIPO.texto}</p>
          <ul className="mt-10 min-w-0 divide-y divide-white/15 border-y border-white/15">
            {EQUIPO.tareas.map((t) => (
              <li
                key={t.verbo}
                className="grid gap-3 py-7 md:grid-cols-[minmax(0,auto)_minmax(0,1fr)] md:items-baseline md:gap-6 md:py-10 lg:gap-8"
              >
                <span className="font-head text-[clamp(2rem,3.6vw,3rem)] leading-none font-extrabold tracking-[-0.03em] text-sol">
                  {t.verbo}
                </span>
                <span className="min-w-0 text-lg text-white/80 md:text-xl">{t.texto}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
