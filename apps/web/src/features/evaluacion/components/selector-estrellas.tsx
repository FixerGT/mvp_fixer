'use client'

import { ETIQUETA_ESTRELLAS, VALORES_ESTRELLAS, type Estrellas } from '../content/textos'

/**
 * Grupo de radios nativos con forma de estrella: se elige con clic, toque o flechas del teclado.
 */
export function SelectorEstrellas({
  valor,
  onCambiar,
  leyenda,
  error,
}: {
  valor: Estrellas | null
  onCambiar: (v: Estrellas) => void
  leyenda: string
  error?: string | null
}) {
  return (
    <fieldset aria-describedby={error ? 'estrellas-error' : undefined}>
      <legend className="text-[15px] font-semibold text-ink">{leyenda}</legend>
      <div className="mt-2 flex items-center gap-1">
        {VALORES_ESTRELLAS.map((n) => {
          const llena = valor !== null && n <= valor
          return (
            <label
              key={n}
              className="relative grid h-12 w-12 cursor-pointer place-items-center rounded-full transition-transform hover:scale-110 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-coral"
            >
              <input
                type="radio"
                name="estrellas"
                value={n}
                checked={valor === n}
                onChange={() => onCambiar(n)}
                aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}: ${ETIQUETA_ESTRELLAS[n]}`}
                className="sr-only"
              />
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className={`h-9 w-9 transition-colors ${llena ? 'text-sol' : 'text-soft'}`}
              >
                <path
                  fill="currentColor"
                  stroke={llena ? 'var(--sol-d)' : 'var(--mut)'}
                  strokeOpacity={llena ? 0.5 : 1}
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                  d="M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.87l-5.5 2.88 1.05-6.12L3.1 9.3l6.15-.9L12 2.8z"
                />
              </svg>
            </label>
          )
        })}
        <span aria-live="polite" className="ml-2 text-[15px] font-semibold text-mut">
          {valor ? ETIQUETA_ESTRELLAS[valor] : ''}
        </span>
      </div>
      {error && (
        <p id="estrellas-error" className="mt-1 text-sm font-medium text-coral-d">
          {error}
        </p>
      )}
    </fieldset>
  )
}
