'use client'

import { ASI_FUNCIONA, PASOS } from '../content/textos'
import { useLanding } from '../model/rol'
import { PorRol } from './por-rol'

/** Cuatro pasos según el rol elegido en el hero. */
export function AsiFunciona() {
  const { rol, cambiarRol } = useLanding()
  const actual = rol ?? 'cliente'
  const otro = actual === 'cliente' ? 'oficio' : 'cliente'
  return (
    <section id="como-funciona" aria-labelledby="como-titulo" className="py-24 md:py-36">
      <div className="mx-auto max-w-[1200px] px-4 md:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <h2 id="como-titulo" className="text-[clamp(2.25rem,6vw,4.5rem)] text-ink">
            {ASI_FUNCIONA.titulo}
          </h2>
          <button
            type="button"
            onClick={() => cambiarRol(otro)}
            className="inline-flex min-h-11 items-center self-start rounded-full text-left font-bold text-anil underline decoration-anil/30 decoration-2 underline-offset-[6px] hover:decoration-anil md:self-auto"
          >
            <PorRol>{(r, marca) => <span {...marca}>{ASI_FUNCIONA.cambiar[r]}</span>}</PorRol>
          </button>
        </div>

        <div aria-live="polite">
          <PorRol>
            {(r, marca) => (
              <ol {...marca} className="relative mt-14 grid gap-12 md:mt-20 md:grid-cols-4 md:gap-8">
                {/* Línea que une los pasos, como el trazo del techo */}
                <span aria-hidden className="absolute top-7 left-7 hidden h-[3px] w-[calc(100%-3.5rem)] rounded-full bg-anil-l md:block" />
                <span aria-hidden className="absolute top-14 bottom-14 left-[27px] w-[3px] rounded-full bg-anil-l md:hidden" />
                {PASOS[r].map((p, i) => (
                  <li key={p.titulo} className="relative flex gap-5 md:flex-col md:gap-8">
                    <span
                      aria-hidden
                      className={`relative grid h-14 w-14 shrink-0 place-items-center rounded-full font-head text-2xl font-extrabold ${
                        i === PASOS[r].length - 1 ? 'bg-sol text-ink' : 'bg-anil text-white'
                      }`}
                    >
                      {i + 1}
                    </span>
                    <div className="pt-2 md:pt-0">
                      <h3 className="text-2xl text-ink md:text-[1.75rem]">
                        <span className="sr-only">Paso {i + 1}: </span>
                        {p.titulo}
                      </h3>
                      <p className="mt-2 max-w-[28ch] text-lg text-mut">{p.texto}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </PorRol>
        </div>
      </div>
    </section>
  )
}
