'use client'

import Link from 'next/link'
import { useRef, type KeyboardEvent } from 'react'
import { ENLACES, HERO, type Rol } from '../content/textos'
import { useLanding } from '../model/rol'
import { Portada } from './ilustraciones/portada'

const ROLES: Rol[] = ['cliente', 'oficio']

/** Selector segmentado accesible (tablist) que cambia el rol de todo el landing. */
function SelectorRol() {
  const { rol, cambiarRol } = useLanding()
  const refs = useRef<Record<Rol, HTMLButtonElement | null>>({ cliente: null, oficio: null })

  function alTeclado(e: KeyboardEvent<HTMLButtonElement>) {
    const i = ROLES.indexOf(rol)
    const destino =
      e.key === 'ArrowRight' ? ROLES[(i + 1) % ROLES.length]
      : e.key === 'ArrowLeft' ? ROLES[(i - 1 + ROLES.length) % ROLES.length]
      : e.key === 'Home' ? ROLES[0]
      : e.key === 'End' ? ROLES[ROLES.length - 1]
      : null
    if (!destino) return
    e.preventDefault()
    cambiarRol(destino)
    refs.current[destino]?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label="¿Qué buscas en Fixer?"
      className="inline-grid w-full grid-cols-2 rounded-full bg-anil-l p-1.5 sm:w-auto"
    >
      {ROLES.map((r) => {
        const activo = rol === r
        return (
          <button
            key={r}
            ref={(el) => {
              refs.current[r] = el
            }}
            id={`pestana-${r}`}
            type="button"
            role="tab"
            aria-selected={activo}
            aria-controls="panel-rol"
            tabIndex={activo ? 0 : -1}
            onClick={() => cambiarRol(r)}
            onKeyDown={alTeclado}
            className={`min-h-[48px] rounded-full px-4 text-[15px] font-bold whitespace-nowrap transition-[background-color,color,box-shadow] duration-200 sm:px-6 sm:text-base ${
              activo ? 'bg-white text-anil shadow-[0_2px_10px_-2px_rgb(23_21_94/0.25)]' : 'text-ink/70 hover:text-ink'
            }`}
          >
            {HERO[r].pestana}
          </button>
        )
      })}
    </div>
  )
}

export function Hero() {
  const { rol, cambiado } = useLanding()
  const t = HERO[rol]
  return (
    <section aria-labelledby="hero-titulo" className="overflow-hidden">
      <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 pt-8 pb-16 md:grid-cols-[1.05fr_0.95fr] md:gap-6 md:px-8 md:pt-16 md:pb-28">
        <div>
          <SelectorRol />
          <div id="panel-rol" role="tabpanel" aria-labelledby={`pestana-${rol}`} className="mt-8 md:mt-12">
            <div key={rol} className={cambiado ? 'hero-cambio' : undefined}>
              <h1
                id="hero-titulo"
                className="max-w-[11ch] text-[clamp(3rem,13vw,6rem)] leading-[0.95] tracking-[-0.035em] text-ink"
              >
                {t.titulo}
              </h1>
              <p className="mt-6 max-w-[34ch] text-lg leading-relaxed text-mut md:mt-8 md:text-xl">{t.texto}</p>
            </div>
            {rol === 'cliente' && (
              <p className="mt-6">
                <Link
                  href={ENLACES.ingresar}
                  className="inline-flex min-h-11 items-center font-bold text-anil underline decoration-anil/30 decoration-2 underline-offset-[6px] hover:decoration-anil"
                >
                  ¿Ya eres cliente? Entra a Mi hogar
                </Link>
              </p>
            )}
            <a
              href="#historia"
              className="mt-6 inline-flex items-center gap-2 rounded-full py-2 font-bold text-anil underline decoration-anil/30 decoration-2 underline-offset-[6px] transition-colors hover:decoration-anil"
            >
              Conoce a Don Neto
              <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 3v10M3.5 8.5 8 13l4.5-4.5" />
              </svg>
            </a>
          </div>
        </div>
        <Portada className="mx-auto h-auto w-full max-w-[420px] md:max-w-[560px]" />
      </div>
    </section>
  )
}
