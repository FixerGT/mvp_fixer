import Link from 'next/link'
import { ASI_FUNCIONA, ENLACES, HERO } from '../content/textos'
import { CrearCuenta, Ingresar } from './botones-cuenta'
import { Portada } from './ilustraciones/portada'

export function Hero() {
  return (
    <section aria-labelledby="hero-titulo" className="overflow-hidden">
      <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 pt-10 pb-24 md:grid-cols-[1.05fr_0.95fr] md:gap-6 md:px-8 md:pt-20 md:pb-32">
        <div>
          <div className="mt-0 md:mt-0">
            <h1
              id="hero-titulo"
              className="max-w-[11ch] text-[clamp(3rem,13vw,6rem)] leading-[0.95] tracking-[-0.035em] text-ink"
            >
              {HERO.titulo}
            </h1>
            <p className="mt-6 max-w-[34ch] text-lg leading-relaxed text-mut md:mt-8 md:text-xl">{HERO.texto}</p>
          </div>
          <div id="portada-acciones" className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <CrearCuenta estilo="principal" className="min-h-[52px] px-8" />
            <Ingresar estilo="secundario" className="min-h-[52px] px-6" />
          </div>
          <p className="mt-6">
            <Link
              href={ENLACES.trabaja}
              className="inline-flex min-h-11 items-center font-bold text-anil underline decoration-anil/30 decoration-2 underline-offset-[6px] hover:decoration-anil"
            >
              {ASI_FUNCIONA.enlaceOficio}
            </Link>
          </p>
          <p className="mt-4">
            <Link
              href={ENLACES.ingresar}
              className="inline-flex min-h-11 items-center font-bold text-anil underline decoration-anil/30 decoration-2 underline-offset-[6px] hover:decoration-anil"
            >
              ¿Ya eres cliente? Entra a Mi hogar
            </Link>
          </p>
          <a
            href="#historia"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full font-bold text-anil underline decoration-anil/30 decoration-2 underline-offset-[6px] transition-colors hover:decoration-anil"
          >
            Conoce a Don Neto
            <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3v10M3.5 8.5 8 13l4.5-4.5" />
            </svg>
          </a>
        </div>
        <Portada className="mx-auto h-auto w-full max-w-[420px] md:max-w-[560px]" />
      </div>
    </section>
  )
}