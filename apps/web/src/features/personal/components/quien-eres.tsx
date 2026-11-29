'use client'

import { nombreMunicipio, type Proveedor } from '@fixer/domain'
import { TEXTOS_PERSONAL as T } from '../content/textos'
import { AvisoQuienEres } from './piezas'

/** En la demo, la persona elige quién es. */
export function QuienEres({
  proveedores,
  enlaceInvalido,
  alElegir,
}: {
  proveedores: Proveedor[]
  enlaceInvalido: boolean
  alElegir: (id: string) => void
}) {
  return (
    <div className="mx-auto max-w-xl px-4 pt-6 pb-12">
      <h1 className="text-[32px]">{T.quienEres}</h1>
      <p className="mt-2 text-[18px] text-mut">{T.elegirAyuda}</p>
      {enlaceInvalido && (
        <p
          role="alert"
          className="mt-4 rounded-control bg-coral-l px-4 py-3 text-[17px] font-medium text-coral-d"
        >
          {T.enlaceInvalido}
        </p>
      )}
      <ul className="mt-5 space-y-3">
        {proveedores.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => alElegir(p.id)}
              className="flex min-h-16 w-full flex-col items-start justify-center rounded-card border-2 border-line bg-white px-5 py-3 text-left transition-colors hover:border-anil"
            >
              <span className="text-[20px] font-semibold">{p.nombre}</span>
              <span className="text-[15px] text-mut">
                {p.municipios.map(nombreMunicipio).join(', ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <AvisoQuienEres className="mt-6" />
    </div>
  )
}
