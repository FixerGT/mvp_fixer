'use client'

import { HISTORIA } from '../content/textos'
import { DonNeto } from './ilustraciones/don-neto'

/** Franja corta de Don Neto entre secciones. */
export function HistoriaFranja() {
  return (
    <section
      id="historia"
      aria-labelledby="historia-franja-titulo"
      className="border-y border-line bg-cielo py-16 md:py-20"
    >
      <div className="mx-auto flex max-w-[1200px] flex-col items-center gap-8 px-4 text-center md:flex-row md:gap-12 md:px-8 md:text-left">
        <div className="h-32 w-28 shrink-0 md:h-40 md:w-36">
          <DonNeto pose="parado" />
        </div>
        <div>
          <h2 id="historia-franja-titulo" className="font-head text-2xl font-bold text-ink md:text-3xl">
            {HISTORIA.titulo}
          </h2>
          <p className="mt-3 max-w-[42ch] text-lg text-mut">{HISTORIA.descripcion}</p>
        </div>
      </div>
    </section>
  )
}