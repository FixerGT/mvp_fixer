'use client'

import { useEffect, useRef, useState } from 'react'
import { alAcercarse, cargarGsap } from '../animations/cargar-gsap'
import { crearHistoria } from '../animations/historia'
import { HISTORIA } from '../content/textos'
import { useMovimientoReducido } from '../hooks/use-movimiento-reducido'
import { EscenaSala } from './ilustraciones/escena-sala'

const M = HISTORIA.momentos

/** La historia de Don Neto: escena fija al scroll (o fotogramas estáticos si se pidió menos movimiento). */
export function Historia() {
  const reducido = useMovimientoReducido()
  return (
    <section id="historia" aria-labelledby="historia-titulo" className="bg-cielo">
      <div className="mx-auto max-w-[1200px] px-4 pt-20 md:px-8 md:pt-32">
        <h2 id="historia-titulo" className="text-[clamp(2.25rem,6vw,4.5rem)] text-ink">
          {HISTORIA.titulo}
        </h2>
      </div>
      {reducido ? <Fotogramas /> : <EscenaFija />}
    </section>
  )
}

function EscenaFija() {
  const raiz = useRef<HTMLDivElement>(null)
  const barra = useRef<HTMLDivElement>(null)
  const [activo, setActivo] = useState(1)

  useEffect(() => {
    const el = raiz.current
    if (!el) return
    let deshacer = () => {}
    let vivo = true
    const dejarDeObservar = alAcercarse(el, () => {
      cargarGsap().then((g) => {
        if (!vivo) return
        deshacer = crearHistoria(g, el, {
          momento: (i) => setActivo(i),
          progreso: (p) => {
            if (barra.current) barra.current.style.transform = `scaleX(${p})`
          },
        })
      })
    })
    return () => {
      vivo = false
      dejarDeObservar()
      deshacer()
    }
  }, [])

  return (
    <div ref={raiz} className="historia-pista relative">
      <div className="historia-fija sticky flex flex-col items-center gap-5 px-4 pb-6 md:flex-row md:justify-center md:gap-12 md:px-8 md:pb-0">
        <EscenaSala
          fotograma={1}
          titulo={HISTORIA.titulo}
          descripcion={HISTORIA.descripcion}
          className="historia-escena h-auto shrink-0 drop-shadow-[0_24px_40px_rgba(23,21,94,0.16)]"
        />
        <div className="w-full max-w-[420px] md:w-[min(34vw,420px)]">
          <ol className="historia-rotulos relative" aria-label="Momentos de la historia">
            {M.map((m, i) => (
              <li key={m.rotulo} className="historia-rotulo" data-activo={activo === i + 1 || undefined}>
                <span className="historia-mascara">
                  <span className="historia-linea font-head text-[clamp(1.75rem,4.2vw,3rem)] leading-[1.02] font-extrabold tracking-tight text-ink">
                    {m.rotulo}
                  </span>
                </span>
                <span className="historia-mascara">
                  <span className="historia-linea historia-apoyo text-lg text-mut md:text-xl">{m.apoyo}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex items-center gap-3" aria-hidden>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-anil-l">
              <div ref={barra} className="h-full origin-left rounded-full bg-anil" style={{ transform: 'scaleX(0)' }} />
            </div>
            <span className="font-ui text-sm font-semibold text-mut tabular-nums">
              {activo} de {M.length}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function Fotogramas() {
  return (
    <ol className="mx-auto grid max-w-[1200px] gap-x-8 gap-y-14 px-4 pt-12 pb-24 sm:grid-cols-2 md:px-8 lg:grid-cols-3">
      {M.map((m, i) => (
        <li key={m.rotulo}>
          <figure>
            <EscenaSala fotograma={i + 1} titulo={m.rotulo} descripcion={m.alt} className="h-auto w-full" />
            <figcaption className="mt-5">
              <span className="block font-head text-2xl font-extrabold tracking-tight text-ink">{m.rotulo}</span>
              <span className="mt-1 block text-lg text-mut">{m.apoyo}</span>
            </figcaption>
          </figure>
        </li>
      ))}
    </ol>
  )
}
