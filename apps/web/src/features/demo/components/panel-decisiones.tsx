'use client'

import { FIXO_CONFIG } from '@fixer/domain'
import { useEffect, useId, useRef } from 'react'
import { DECISIONES_EDGAR, YA_RESUELTO } from '../content/decisiones'
import { TEXTOS_DEMO } from '../content/textos'
import { IconoCerrar } from './iconos'

/**
 * Hoja lateral con las decisiones del negocio que tiene que tomar Edgar.
 * <dialog> nativo: atrapa el foco, se cierra con Escape y devuelve el foco al botón.
 */
export function PanelDecisiones({ abierto, alCerrar }: { abierto: boolean; alCerrar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const tid = useId()
  const t = TEXTOS_DEMO.decisiones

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
      className="demo-hoja my-0 mr-0 ml-auto h-dvh max-h-none w-[min(480px,100vw)] max-w-none border-0 border-l border-line bg-white p-0 font-ui text-ink shadow-float backdrop:bg-ink/40"
    >
      {abierto && (
        <div className="flex h-full flex-col">
          <header className="flex items-start gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0 flex-1">
              <h2 id={tid} className="font-head text-[24px]">
                {t.titulo}
              </h2>
              <p className="mt-1 text-[14px] text-mut">{t.intro}</p>
            </div>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label={t.cerrar}
              className="grid size-10 shrink-0 place-items-center rounded-full text-mut hover:bg-anil-l hover:text-anil"
            >
              <IconoCerrar />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 text-[14px] leading-snug">
            {DECISIONES_EDGAR.map((d) => (
              <article key={d.id} className="rounded-card border border-line p-4">
                <h3 className="font-ui text-[15.5px] font-semibold tracking-normal">
                  {d.pregunta}
                </h3>
                <dl className="mt-2.5 space-y-2">
                  <div>
                    <dt className="text-[12.5px] font-semibold text-mut">{t.enDemo}</dt>
                    <dd className="mt-0.5">
                      <span className="inline-block rounded-control bg-anil-l px-2 py-0.5 font-semibold text-anil-d">
                        {d.enDemo(FIXO_CONFIG)}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12.5px] font-semibold text-mut">{t.sugerencia}</dt>
                    <dd className="mt-0.5">{d.sugerencia}</dd>
                  </div>
                  {d.falta && (
                    <div>
                      <dt className="text-[12.5px] font-semibold text-coral-d">{t.falta}</dt>
                      <dd>
                        <ul className="mt-0.5 list-disc space-y-0.5 pl-5">
                          {d.falta.map((f) => (
                            <li key={f}>{f}</li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  )}
                </dl>
                {d.opciones.length > 0 && (
                  <details className="group mt-3">
                    <summary className="cursor-pointer rounded-control font-semibold text-anil">
                      {t.opciones}
                    </summary>
                    <ul className="mt-2 space-y-2">
                      {d.opciones.map((o) => (
                        <li key={o.nombre} className="rounded-control bg-soft px-3 py-2">
                          <p className="font-semibold">{o.nombre}</p>
                          <p className="mt-0.5">
                            <span className="font-semibold text-ok">{t.aFavor}: </span>
                            {o.aFavor}
                          </p>
                          <p>
                            <span className="font-semibold text-coral-d">{t.enContra}: </span>
                            {o.enContra}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            ))}

            <section
              aria-labelledby={`${tid}-resuelto`}
              className="rounded-card bg-ok-l p-4 text-ok"
            >
              <h3
                id={`${tid}-resuelto`}
                className="font-ui text-[15.5px] font-semibold tracking-normal"
              >
                {t.resuelto}
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {YA_RESUELTO.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </dialog>
  )
}
