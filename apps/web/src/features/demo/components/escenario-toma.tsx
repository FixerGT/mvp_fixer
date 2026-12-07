'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { Boton } from '@/shared/ui/boton'
import { TEXTOS_DEMO } from '../content/textos'

export interface AccionToma {
  etiqueta: string
  alClick: () => void
  deshabilitada?: boolean
  ocupada?: boolean
}

interface Props {
  linea: string
  /** «Escena 3 de 22», solo para quien no ve la pantalla. */
  escena: string
  fallo: string | null
  /** Se anuncia al terminar, sin sumar otra línea visible. */
  termino: boolean
  alVolver: () => void
  /** null al final: Volver queda como el único botón principal. */
  accion: AccionToma | null
  children: ReactNode
}

const tamano = 'min-h-11! px-4! text-[15px]'

/** Fondo limpio de la toma: una línea, el aparato y Pausa. */
export function EscenarioToma({ linea, escena, fallo, termino, alVolver, accion, children }: Props) {
  const t = TEXTOS_DEMO.video
  const principal = useRef<HTMLButtonElement>(null)
  const volver = useRef<HTMLButtonElement>(null)
  const hayAccion = accion != null

  useEffect(() => {
    principal.current?.focus()
  }, [])

  useEffect(() => {
    if (!hayAccion) volver.current?.focus()
  }, [hayAccion])

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg">
      <div className="px-5 pt-5 pb-1 text-center">
        <h1 aria-live="polite" className="font-head text-[22px] leading-tight font-bold text-ink md:text-[26px]">
          <span className="sr-only">{escena}. </span>
          {linea}
        </h1>
        {fallo && (
          <p role="alert" className="mx-auto mt-2 max-w-md text-[15px] font-medium text-coral-d">
            {fallo}
          </p>
        )}
        {termino && (
          <p role="status" className="sr-only">
            {t.listo}
          </p>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col px-4">{children}</div>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <Boton
          ref={volver}
          variante={accion ? 'fantasma' : 'principal'}
          onClick={alVolver}
          className={tamano}
        >
          {t.volver}
        </Boton>
        {accion && (
          <Boton
            ref={principal}
            variante="principal"
            onClick={accion.alClick}
            disabled={accion.deshabilitada}
            aria-busy={accion.ocupada || undefined}
            className={`${tamano} px-5!`}
          >
            {accion.etiqueta}
          </Boton>
        )}
      </div>
    </div>
  )
}
