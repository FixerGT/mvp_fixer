'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { PRIVACIDAD_FIXER } from '../content/privacidad'
import { TERMINOS_FIXER } from '../content/terminos'
import type { DocumentoLegal } from '../content/tipos'
import { TextoLegal } from './texto-legal'

const DOCS = {
  privacidad: { doc: PRIVACIDAD_FIXER, href: '/privacidad' },
  terminos: { doc: TERMINOS_FIXER, href: '/terminos' },
} as const

/**
 * Aviso o términos en un cuadro, sin salir del formulario.
 * Quien quiera la página completa la abre en otra pestaña.
 */
export function CuadroLegal({
  cual,
  abierto,
  alCerrar,
}: {
  cual: keyof typeof DOCS
  abierto: boolean
  alCerrar: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const tid = useId()
  const { doc, href } = DOCS[cual]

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
      aria-labelledby={tid}
      className="m-auto w-[min(720px,calc(100vw-32px))] max-h-[min(85dvh,820px)] border border-line bg-white p-0 font-ui text-ink shadow-float backdrop:bg-ink/40"
    >
      {abierto && (
        <div className="flex max-h-[min(85dvh,820px)] flex-col p-5 sm:p-6">
          <h2 id={tid} className="font-head text-[22px] font-bold text-ink">
            {doc.titulo}
          </h2>
          <p className="mt-1 text-[14px] text-mut">
            Última actualización: <time>{doc.fechaActualizacion}</time>
          </p>
          <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
            <Cuerpo doc={doc} />
          </div>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center font-semibold text-anil underline underline-offset-4"
            >
              Abrir en otra pestaña
            </a>
            <button
              type="button"
              onClick={alCerrar}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-anil px-5 font-semibold text-white"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </dialog>
  )
}

/** Botón fuera de la etiqueta del checkbox: abre el cuadro y no marca la casilla. */
export function EnlaceLegal({ cual, children }: { cual: keyof typeof DOCS; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setAbierto(true)
        }}
        className="font-semibold text-anil underline underline-offset-2"
      >
        {children}
      </button>
      <CuadroLegal cual={cual} abierto={abierto} alCerrar={() => setAbierto(false)} />
    </>
  )
}

function Cuerpo({ doc }: { doc: DocumentoLegal }) {
  return (
    <div className="flex flex-col gap-6 text-[15px] leading-relaxed">
      {doc.introduccion && (
        <p>
          <TextoLegal texto={doc.introduccion} />
        </p>
      )}
      {doc.secciones.map((s) => (
        <section key={s.id}>
          <h3 className="font-head text-[18px] font-bold text-ink">{s.titulo}</h3>
          <div className="mt-2 flex flex-col gap-3">
            {s.bloques.map((b, i) =>
              b.tipo === 'p' ? (
                <p key={i}>
                  <TextoLegal texto={b.texto} />
                </p>
              ) : (
                <ul key={i} className="list-disc space-y-1 pl-5 marker:text-anil">
                  {b.items.map((item) => (
                    <li key={item}>
                      <TextoLegal texto={item} />
                    </li>
                  ))}
                </ul>
              ),
            )}
          </div>
        </section>
      ))}
    </div>
  )
}
