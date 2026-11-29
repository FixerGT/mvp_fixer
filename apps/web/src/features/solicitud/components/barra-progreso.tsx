import { PASOS, type Paso } from '../model/borrador'
import { TITULOS_PASO } from '../content/textos'

export function BarraProgreso({ paso }: { paso: Paso }) {
  return (
    <div>
      <p className="text-sm font-semibold text-mut">
        Paso {paso} de {PASOS.length}
      </p>
      <ol className="mt-2 grid grid-cols-3 gap-1.5">
        {PASOS.map((p) => (
          <li key={p} aria-current={p === paso ? 'step' : undefined}>
            <span className="sr-only">
              {TITULOS_PASO[p]}
              {p < paso ? ' (listo)' : ''}
            </span>
            <span
              aria-hidden
              className={`block h-1.5 rounded-full transition-colors duration-300 ${p <= paso ? 'bg-anil' : 'bg-line'}`}
            />
          </li>
        ))}
      </ol>
    </div>
  )
}
