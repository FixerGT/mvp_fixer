'use client'

import { CTA_FINAL } from '../content/textos'
import { useLanding } from '../model/rol'
import { destello } from './ilustraciones/destello'
import { CrearCuenta, Ingresar } from './botones-cuenta'

/** Cierre con los botones invertidos: "Crear cuenta" es el principal. */
export function CtaFinal() {
  const { rol, cambiado } = useLanding()
  const t = CTA_FINAL[rol]
  return (
    <section id="empezar" aria-labelledby="cta-titulo" className="relative overflow-hidden bg-anil py-24 text-white md:py-36">
      <svg aria-hidden viewBox="0 0 700 320" className="pointer-events-none absolute -right-24 -bottom-10 w-[640px] opacity-[0.14] md:right-0 md:w-[820px]">
        <path d="M65 255L408 15L683 245" fill="none" stroke="#fff" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M250 125V62H312V96" fill="none" stroke="#fff" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="relative mx-auto max-w-[1200px] px-4 md:px-8">
        <svg aria-hidden viewBox="0 0 60 60" className="h-12 w-12">
          <path d={destello(30, 30, 28)} fill="var(--sol)" />
        </svg>
        <div key={rol} className={cambiado ? 'hero-cambio' : undefined}>
          <h2 id="cta-titulo" className="mt-8 max-w-[14ch] text-[clamp(2.5rem,7vw,5.25rem)]">
            {t.titulo}
          </h2>
          <p className="mt-5 max-w-[34ch] text-lg text-white/85 md:text-xl">{t.texto}</p>
        </div>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:gap-4">
          <CrearCuenta estilo="sol" className="px-8" />
          <Ingresar estilo="contorno-claro" className="px-8" />
        </div>
      </div>
    </section>
  )
}
