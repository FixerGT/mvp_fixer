'use client'

import type { Evaluacion } from '@fixer/domain'
import { useState } from 'react'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import {
  ETIQUETA_ESTRELLAS,
  EVALUACION,
  VALORES_ESTRELLAS,
  type Estrellas,
} from '../content/textos'
import { SelectorEstrellas } from './selector-estrellas'

const claseTarjeta = 'rounded-card bg-white p-5 sm:p-6'

/** Formulario de evaluación (una sola vez) o, si ya se envió, el agradecimiento con lo enviado. */
export function TarjetaEvaluacion({
  evaluacion,
  principal,
  enviando,
  error,
  onEnviar,
}: {
  evaluacion: Evaluacion | null
  principal: boolean
  enviando: boolean
  error: string | null
  onEnviar: (estrellas: Estrellas, comentario: string) => Promise<boolean>
}) {
  const [estrellas, setEstrellas] = useState<Estrellas | null>(null)
  const [comentario, setComentario] = useState('')
  const [falta, setFalta] = useState<string | null>(null)

  if (evaluacion) {
    return (
      <section aria-labelledby="evaluacion-titulo" className={`${claseTarjeta} border border-line`}>
        <h2 id="evaluacion-titulo" className="font-ui text-lg font-bold tracking-tight">
          {EVALUACION.gracias}
        </h2>
        <p className="mt-3 flex items-center gap-2">
          <span aria-hidden className="flex gap-0.5 text-sol">
            {VALORES_ESTRELLAS.map((n) => (
              <svg
                key={n}
                viewBox="0 0 24 24"
                className={`h-6 w-6 ${n <= evaluacion.estrellas ? '' : 'text-line'}`}
              >
                <path
                  fill="currentColor"
                  d="M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.87l-5.5 2.88 1.05-6.12L3.1 9.3l6.15-.9L12 2.8z"
                />
              </svg>
            ))}
          </span>
          <span className="text-[15px] font-semibold text-ink">
            {evaluacion.estrellas} de 5 · {ETIQUETA_ESTRELLAS[evaluacion.estrellas]}
          </span>
        </p>
        {evaluacion.comentario && (
          <blockquote className="mt-3 rounded-control bg-soft px-4 py-3 text-[15px] text-ink">
            “{evaluacion.comentario}”
          </blockquote>
        )}
      </section>
    )
  }

  async function enviar() {
    if (!estrellas) {
      setFalta(EVALUACION.falta)
      document.querySelector<HTMLInputElement>('input[name="estrellas"]')?.focus()
      return
    }
    await onEnviar(estrellas, comentario.trim())
  }

  return (
    <section
      aria-labelledby="evaluacion-titulo"
      className={`${claseTarjeta} ${principal ? 'border-2 border-anil shadow-[0_12px_32px_-18px_rgb(59_51_230/0.55)]' : 'border border-line'}`}
    >
      <h2 id="evaluacion-titulo" className="font-ui text-lg font-bold tracking-tight">
        {EVALUACION.titulo}
      </h2>
      <p className="mt-1 text-[15px] text-mut">{EVALUACION.texto}</p>

      <form
        className="mt-4 grid gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void enviar()
        }}
      >
        <SelectorEstrellas
          valor={estrellas}
          onCambiar={(v) => {
            setEstrellas(v)
            setFalta(null)
          }}
          leyenda={EVALUACION.leyenda}
          error={falta}
        />
        <div>
          <label
            htmlFor="comentario-evaluacion"
            className="block text-[15px] font-semibold text-ink"
          >
            {EVALUACION.comentario} <span className="font-normal text-mut">(opcional)</span>
          </label>
          <textarea
            id="comentario-evaluacion"
            rows={3}
            maxLength={500}
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            placeholder={EVALUACION.placeholder}
            className="mt-1.5 block w-full resize-y rounded-control border border-line bg-white px-4 py-3 text-base placeholder:text-mut/80 focus:border-anil"
          />
        </div>
        <Boton
          type="submit"
          variante={principal ? 'principal' : 'secundario'}
          className="w-full"
          disabled={enviando}
          aria-busy={enviando}
        >
          {enviando ? 'Enviando…' : EVALUACION.enviar}
        </Boton>
        <Alerta mensaje={error} />
      </form>
    </section>
  )
}
