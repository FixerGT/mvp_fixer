'use client'

import { useRef, type KeyboardEvent } from 'react'
import { HERO, type Rol } from '../content/textos'
import { useLanding } from '../model/rol'
import { Portada } from './ilustraciones/portada'
import { PorRol } from './por-rol'

const ROLES: Rol[] = ['cliente', 'oficio']

/** Selector segmentado accesible (tablist) que cambia el rol de todo el landing. */
function SelectorRol() {
  const { rol, cambiarRol } = useLanding()
  // Mientras se hidrata, el rol real lo marca el script en línea y el CSS pinta la pestaña activa.
  const actual = rol ?? 'cliente'
  const refs = useRef<Record<Rol, HTMLButtonElement | null>>({ cliente: null, oficio: null })

  function alTeclado(e: KeyboardEvent<HTMLButtonElement>) {
    const i = ROLES.indexOf(actual)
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
      className="inline-grid w-full grid-cols-2 rounded-full bg-anil-l p-1.5 sm:w-auto sm:grid-cols-[auto_auto]"
    >
      {ROLES.map((r) => {
        const activo = actual === r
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
            data-pestana={r}
            data-pendiente={rol === null || undefined}
            onClick={() => cambiarRol(r)}
            onKeyDown={alTeclado}
            className="rol-pestana min-h-[48px] rounded-full px-4 text-[15px] font-bold whitespace-nowrap text-ink/70 transition-[background-color,color,box-shadow] duration-200 hover:text-ink aria-selected:bg-white aria-selected:text-anil aria-selected:shadow-[0_2px_10px_-2px_rgb(23_21_94/0.25)] sm:px-6 sm:text-base"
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
  return (
    <section aria-labelledby="hero-titulo" className="overflow-hidden">
      <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 pt-8 pb-16 md:grid-cols-[1.05fr_0.95fr] md:gap-6 md:px-8 md:pt-16 md:pb-28">
        <div className="min-w-0">
          <SelectorRol />
          <div id="panel-rol" role="tabpanel" aria-labelledby={`pestana-${rol ?? 'cliente'}`} className="mt-8 md:mt-12">
            {/* Solo se vuelve a montar (y se anima) cuando la persona cambia de rol. */}
            <div key={cambiado ? (rol ?? 'cliente') : 'inicial'} className={cambiado ? 'hero-cambio' : undefined}>
              <h1
                id="hero-titulo"
                className="max-w-[11ch] text-[clamp(3rem,13vw,6rem)] leading-[0.95] tracking-[-0.035em] text-ink"
              >
                <PorRol>{(r, marca) => <span {...marca}>{HERO[r].titulo}</span>}</PorRol>
              </h1>
              <p className="mt-6 max-w-[34ch] text-lg leading-relaxed text-mut md:mt-8 md:text-xl">
                <PorRol>{(r, marca) => <span {...marca}>{HERO[r].texto}</span>}</PorRol>
              </p>
            </div>
            <a
              href="#historia"
              className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-full font-bold text-anil underline decoration-anil/30 decoration-2 underline-offset-[6px] transition-colors hover:decoration-anil"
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
