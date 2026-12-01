'use client'

import { useEffect, useId, useRef } from 'react'
import { PREGUNTAS_EDGAR, YA_RESUELTO } from '../content/preguntas'
import { TEXTOS_DEMO } from '../content/textos'
import { IconoCerrar } from './iconos'

/** «acceso con teléfono + código;» → «Acceso con teléfono + código». */
function comoFrase(texto: string): string {
  const limpio = texto.replace(/[;.]\s*$/, '')
  return limpio.charAt(0).toUpperCase() + limpio.slice(1)
}

/**
 * Hoja lateral con las preguntas del negocio que decide Edgar
 * (resumen de docs/preguntas-para-edgar.md).
 * <dialog> nativo: atrapa el foco, se cierra con Escape y devuelve el foco al botón.
 */
export function PanelPreguntas({ abierto, alCerrar }: { abierto: boolean; alCerrar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const tid = useId()
  const t = TEXTOS_DEMO.preguntas

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) d.showModal()
    if (!abierto && d.open) d.close()
  }, [abierto])

  return (
    <dialog
      ref={ref}
      onClose={alCerrar}
      onClick={(e) => {
        // Clic en el velo (fuera de la hoja): cerrar.
        if (e.target === e.currentTarget) ref.current?.close()
      }}
      aria-labelledby={tid}
      className="demo-hoja my-0 mr-0 ml-auto h-dvh max-h-none w-[min(520px,100vw)] max-w-none border-0 border-l border-line bg-white p-0 font-ui text-ink shadow-float backdrop:bg-ink/40"
    >
      {abierto && (
        <div className="flex h-full flex-col">
          <header className="flex items-start gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0 flex-1">
              <h2 id={tid} className="font-head text-[24px] font-bold">
                {t.titulo}
              </h2>
              <p className="mt-1 text-[14px] text-mut">{t.intro}</p>
            </div>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label={t.cerrar}
              className="grid size-11 shrink-0 place-items-center rounded-full text-mut hover:bg-anil-l hover:text-anil"
            >
              <IconoCerrar />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 text-[14.5px] leading-snug">
            {PREGUNTAS_EDGAR.map((seccion, i) => (
              <section key={seccion.titulo} className="rounded-card border border-line p-4">
                <h3 className="font-ui text-[16px] font-semibold">
                  {i + 1}. {seccion.titulo}
                </h3>
                <ol className="mt-2.5 space-y-2.5">
                  {seccion.preguntas.map((p) => (
                    <li key={p.pregunta}>
                      <p className="font-medium">{p.pregunta}</p>
                      {p.hoy && (
                        <p className="mt-0.5 text-mut">
                          <span className="mr-1.5 inline-block rounded-control bg-anil-l px-1.5 text-[12.5px] font-semibold text-anil-d">
                            {t.hoy}
                          </span>
                          {p.hoy}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            ))}

            <section
              aria-labelledby={`${tid}-resuelto`}
              className="rounded-card bg-ok-l p-4 text-ok"
            >
              <h3 id={`${tid}-resuelto`} className="font-ui text-[16px] font-semibold">
                {t.resuelto}
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {YA_RESUELTO.map((r) => (
                  <li key={r}>{comoFrase(r)}</li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </dialog>
  )
}
