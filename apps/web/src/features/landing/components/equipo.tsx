import { EQUIPO } from '../content/textos'
import { EquipoFixer } from './ilustraciones/equipo-fixer'

/** "Detrás hay un equipo": personas que validan, cotizan, asignan y llaman. */
export function Equipo() {
  return (
    <section aria-labelledby="equipo-titulo" className="bg-ink py-24 text-white md:py-36">
      <div className="mx-auto grid max-w-[1200px] gap-14 px-4 md:grid-cols-[0.9fr_1.1fr] md:gap-20 md:px-8">
        <div className="md:sticky md:top-32 md:self-start">
          <EquipoFixer className="h-auto w-[220px] md:w-[280px]" />
          <h2 id="equipo-titulo" className="mt-10 text-[clamp(2.25rem,6vw,4.5rem)]">
            {EQUIPO.titulo}
          </h2>
          <p className="mt-5 max-w-[30ch] text-lg text-white/75 md:text-xl">{EQUIPO.texto}</p>
        </div>
        <ul className="divide-y divide-white/15 border-y border-white/15">
          {EQUIPO.tareas.map((t) => (
            <li key={t.verbo} className="grid gap-2 py-7 md:grid-cols-[minmax(0,15rem)_1fr] md:items-baseline md:gap-8 md:py-10">
              <span className="font-head text-[clamp(2.5rem,6vw,4.25rem)] leading-none font-extrabold tracking-[-0.03em] text-sol">
                {t.verbo}
              </span>
              <span className="text-lg text-white/80 md:text-xl">{t.texto}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
