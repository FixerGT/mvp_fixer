'use client'

import {
  FIXO_CONFIG,
  esCalificacionBaja,
  formatoQ,
  type Evaluacion,
  type MetodoPago,
  type Propina,
} from '@fixer/domain'
import { useState } from 'react'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import {
  ETIQUETA_ESTRELLAS,
  EVALUACION,
  PROPINA,
  VALORES_ESTRELLAS,
  type Estrellas,
} from '../content/textos'
import { PROPINA_INICIAL, leerPropina } from '../model/propina'
import { SelectorEstrellas } from './selector-estrellas'
import { SelectorPropina } from './selector-propina'

const claseTarjeta = 'rounded-card bg-white p-5 sm:p-6'

export interface EnvioEvaluacion {
  estrellas: Estrellas
  comentario: string
  etiquetas: string[]
  propina: { montoCentavos: number; metodo: MetodoPago } | null
}

const claseEtiqueta =
  'inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 border-line bg-white px-4 text-[15px] font-semibold text-ink ' +
  'hover:border-anil/50 has-[:checked]:border-anil has-[:checked]:bg-anil-l/60 has-[:checked]:text-anil-d ' +
  'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-coral'

/**
 * Calificar al terminar: estrellas, etiquetas rápidas, comentario y propina opcional. Una sola
 * vez. Si ya calificó, muestra lo enviado y, si no dejó propina, la puede dejar después.
 */
export function TarjetaEvaluacion({
  evaluacion,
  propina,
  puedePropina,
  personal,
  principal,
  enviando,
  error,
  onEnviar,
  onPropina,
}: {
  evaluacion: Evaluacion | null
  propina: Propina | null
  /** ¿Se puede dejar propina ahora? (servicio cerrado, con persona y sin propina). */
  puedePropina: boolean
  /** Nombre de pila de quien hizo el servicio. */
  personal: string | null
  principal: boolean
  enviando: boolean
  error: string | null
  onEnviar: (envio: EnvioEvaluacion) => Promise<boolean>
  onPropina: (propina: { montoCentavos: number; metodo: MetodoPago }) => Promise<boolean>
}) {
  const [estrellas, setEstrellas] = useState<Estrellas | null>(null)
  const [etiquetas, setEtiquetas] = useState<string[]>([])
  const [comentario, setComentario] = useState('')
  const [falta, setFalta] = useState<string | null>(null)
  const [eleccion, setEleccion] = useState(() => PROPINA_INICIAL(FIXO_CONFIG))
  const [errorPropina, setErrorPropina] = useState<string | null>(null)
  const opciones = FIXO_CONFIG.politicas.calificacion.etiquetas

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
        {(evaluacion.etiquetas?.length ?? 0) > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label={EVALUACION.etiquetas}>
            {evaluacion.etiquetas!.map((e) => (
              <li key={e} className="rounded-full bg-anil-l px-3 py-1 text-sm font-semibold text-anil-d">
                {e}
              </li>
            ))}
          </ul>
        )}
        {evaluacion.comentario && (
          <blockquote className="mt-3 rounded-control bg-soft px-4 py-3 text-[15px] text-ink">
            “{evaluacion.comentario}”
          </blockquote>
        )}
        {esCalificacionBaja(evaluacion.estrellas, FIXO_CONFIG) && (
          <p className="mt-3 text-[15px] text-mut">{EVALUACION.baja}</p>
        )}
        {propina && (
          <p className="mt-4 text-[15px] font-semibold text-ok">
            {PROPINA.registrada(formatoQ(propina.montoCentavos), personal ?? PROPINA.tuPersonal)}
          </p>
        )}
        {!propina && puedePropina && (
          <form
            className="mt-5 grid gap-3 border-t border-line pt-5"
            onSubmit={(e) => {
              e.preventDefault()
              const p = leerPropina(eleccion, FIXO_CONFIG)
              if (!p.ok) return setErrorPropina(p.mensaje)
              if (!p.valor) return setErrorPropina(PROPINA.escribeMonto)
              setErrorPropina(null)
              void onPropina(p.valor)
            }}
          >
            <SelectorPropina
              valor={eleccion}
              onCambiar={(v) => {
                setEleccion(v)
                setErrorPropina(null)
              }}
              personal={personal}
              config={FIXO_CONFIG}
              error={errorPropina}
            />
            {eleccion.opcion !== 'sin' && (
              <Boton type="submit" variante="secundario" disabled={enviando} aria-busy={enviando}>
                {enviando ? PROPINA.enviando : PROPINA.dejar}
              </Boton>
            )}
            <Alerta mensaje={error} />
          </form>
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
    const p = puedePropina ? leerPropina(eleccion, FIXO_CONFIG) : ({ ok: true, valor: null } as const)
    if (!p.ok) {
      setErrorPropina(p.mensaje)
      return
    }
    await onEnviar({ estrellas, comentario: comentario.trim(), etiquetas, propina: p.valor })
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
        className="mt-4 grid gap-5"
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
        {opciones.length > 0 && (
          <fieldset>
            <legend className="text-[15px] font-semibold text-ink">
              {EVALUACION.etiquetas} <span className="font-normal text-mut">(opcional)</span>
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {opciones.map((e) => (
                <label key={e} className={claseEtiqueta}>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={etiquetas.includes(e)}
                    onChange={(ev) =>
                      setEtiquetas((x) => (ev.target.checked ? [...x, e] : x.filter((y) => y !== e)))
                    }
                  />
                  {e}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div>
          <label htmlFor="comentario-evaluacion" className="block text-[15px] font-semibold text-ink">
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
        {puedePropina && (
          <SelectorPropina
            valor={eleccion}
            onCambiar={(v) => {
              setEleccion(v)
              setErrorPropina(null)
            }}
            personal={personal}
            config={FIXO_CONFIG}
            error={errorPropina}
          />
        )}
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
