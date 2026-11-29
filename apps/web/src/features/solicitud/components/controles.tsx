'use client'

import type { ReactNode } from 'react'

/** Estilo base de cajas de texto y selects. 16 px para que el teléfono no haga zoom. */
export const claseEntrada =
  'block w-full min-h-12 rounded-control border border-line bg-white px-4 py-3 text-base text-ink ' +
  'placeholder:text-mut/80 transition-colors hover:border-mut/60 focus:border-anil ' +
  'aria-[invalid=true]:border-coral-d aria-[invalid=true]:bg-coral-l/30'

export interface PropsAccesibles {
  id: string
  'aria-invalid': boolean
  'aria-describedby': string | undefined
}

function describedBy(id: string, error?: string, ayuda?: string) {
  return (
    [ayuda ? `${id}-ayuda` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
    undefined
  )
}

export function MensajeError({ id, error }: { id: string; error?: string }) {
  if (!error) return null
  return (
    <p
      id={`${id}-error`}
      className="mt-2 flex items-center gap-1.5 text-sm font-medium text-coral-d"
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="h-4 w-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5.5M12 16.5v.01" />
      </svg>
      {error}
    </p>
  )
}

/** Campo con label real, ayuda opcional y error enlazado por aria-describedby. */
export function Campo({
  id,
  etiqueta,
  error,
  ayuda,
  opcional,
  children,
}: {
  id: string
  etiqueta: string
  error?: string
  ayuda?: string
  opcional?: boolean
  children: (props: PropsAccesibles) => ReactNode
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold text-ink">
        {etiqueta}
        {opcional && <span className="font-normal text-mut"> (opcional)</span>}
      </label>
      {ayuda && (
        <p id={`${id}-ayuda`} className="mb-2 text-sm text-mut">
          {ayuda}
        </p>
      )}
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': describedBy(id, error, ayuda),
      })}
      <MensajeError id={id} error={error} />
    </div>
  )
}

/** Tarjeta seleccionable (radio). Toda la tarjeta es el objetivo táctil. */
export function TarjetaRadio({
  id,
  nombre,
  valor,
  marcada,
  onElegir,
  error,
  errorId,
  compacta = false,
  children,
}: {
  /** Indicador en la esquina, para tarjetas angostas (dos columnas en el teléfono). */
  compacta?: boolean
  id?: string
  nombre: string
  valor: string
  marcada: boolean
  onElegir: (valor: string) => void
  error?: string
  errorId: string
  children: ReactNode
}) {
  return (
    <label
      className={
        'group relative flex min-h-16 cursor-pointer items-center gap-4 rounded-card border-2 bg-white p-4 transition-[border-color,background-color,box-shadow] ' +
        'hover:border-anil/50 has-[:checked]:border-anil has-[:checked]:bg-anil-l/40 has-[:checked]:shadow-[0_6px_20px_-10px_rgb(59_51_230/0.5)] ' +
        'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-coral ' +
        (error ? 'border-coral-d/60' : 'border-line')
      }
    >
      <input
        id={id}
        type="radio"
        name={nombre}
        value={valor}
        checked={marcada}
        onChange={() => onElegir(valor)}
        aria-describedby={error ? errorId : undefined}
        className="peer sr-only"
      />
      <div className={`min-w-0 flex-1 ${compacta ? 'pr-5' : ''}`}>{children}</div>
      <span
        aria-hidden
        className={`${compacta ? 'absolute top-3 right-3 h-5 w-5' : 'h-6 w-6'} grid shrink-0 place-items-center rounded-full border-2 border-mut/70 bg-white transition-colors group-has-[:checked]:border-anil group-has-[:checked]:bg-anil`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-3.5 w-3.5 text-white opacity-0 group-has-[:checked]:opacity-100"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
    </label>
  )
}

/** Dos o más opciones cortas lado a lado (casa / apartamento, sí / no). */
export function Segmento<T extends string>({
  id,
  leyenda,
  nombre,
  opciones,
  valor,
  onCambiar,
}: {
  id: string
  leyenda: string
  nombre: string
  opciones: ReadonlyArray<{ valor: T; etiqueta: string }>
  valor: T
  onCambiar: (v: T) => void
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[15px] font-semibold text-ink">{leyenda}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-control bg-soft p-1">
        {opciones.map((o, i) => (
          <label
            key={o.valor}
            className={
              'relative flex min-h-11 cursor-pointer items-center justify-center rounded-[6px] px-3 text-[15px] font-semibold text-mut transition-colors ' +
              'hover:text-ink has-[:checked]:bg-white has-[:checked]:text-anil has-[:checked]:shadow-sm ' +
              'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-coral'
            }
          >
            <input
              id={i === 0 ? id : undefined}
              type="radio"
              name={nombre}
              value={o.valor}
              checked={valor === o.valor}
              onChange={() => onCambiar(o.valor)}
              className="sr-only"
            />
            {o.etiqueta}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Contador con − y + (habitaciones, baños, niveles). */
export function Contador({
  id,
  etiqueta,
  valor,
  min,
  max,
  onCambiar,
  unidad,
}: {
  id: string
  etiqueta: string
  valor: number
  min: number
  max: number
  onCambiar: (v: number) => void
  /** Para los botones: "habitación" → "Una habitación menos". */
  unidad: string
}) {
  const boton =
    'grid h-11 w-11 place-items-center rounded-full border-2 border-line bg-white text-anil transition-colors ' +
    'hover:border-anil disabled:cursor-not-allowed disabled:border-line disabled:text-mut/40'
  return (
    <div
      id={id}
      role="group"
      aria-labelledby={`${id}-etiqueta`}
      tabIndex={-1}
      className="flex min-h-14 items-center justify-between gap-3 py-1"
    >
      <span id={`${id}-etiqueta`} className="text-[15px] font-semibold text-ink">
        {etiqueta}
      </span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className={boton}
          onClick={() => onCambiar(Math.max(min, valor - 1))}
          disabled={valor <= min}
          aria-label={`Quitar ${unidad}`}
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          >
            <path d="M6 12h12" />
          </svg>
        </button>
        <output
          aria-live="polite"
          className="w-7 text-center text-lg font-bold tabular-nums text-ink"
        >
          {valor}
        </output>
        <button
          type="button"
          className={boton}
          onClick={() => onCambiar(Math.min(max, valor + 1))}
          disabled={valor >= max}
          aria-label={`Agregar ${unidad}`}
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          >
            <path d="M6 12h12M12 6v12" />
          </svg>
        </button>
      </div>
    </div>
  )
}
