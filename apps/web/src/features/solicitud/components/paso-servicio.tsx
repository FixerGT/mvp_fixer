'use client'

import { formatoQ, type ServicioCatalogo } from '@fixer/domain'
import { PRECIO_SEGUN_CASA } from '../content/textos'
import { idCampo, type Borrador, type Errores } from '../model/borrador'
import { MensajeError, TarjetaRadio } from './controles'

export function PasoServicio({
  borrador,
  errores,
  servicios,
  onElegir,
}: {
  borrador: Borrador
  errores: Errores
  servicios: ServicioCatalogo[] | undefined
  onElegir: (servicioId: string) => void
}) {
  const id = idCampo('servicioId')
  const error = errores.servicioId

  if (!servicios) {
    return (
      <div className="grid gap-3" aria-busy="true" aria-label="Cargando servicios">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-card bg-soft" />
        ))}
      </div>
    )
  }

  return (
    <fieldset>
      <legend className="sr-only">Tipo de limpieza</legend>
      <div className="-mt-2 mb-4 empty:hidden">
        <MensajeError id={id} error={error} />
      </div>
      <div className="grid gap-3">
        {servicios.map((s, i) => (
          <TarjetaRadio
            key={s.id}
            id={i === 0 ? id : undefined}
            nombre="servicio"
            valor={s.id}
            marcada={borrador.servicioId === s.id}
            onElegir={onElegir}
            error={error}
            errorId={`${id}-error`}
          >
            <span className="block text-[17px] font-bold text-ink">{s.nombre}</span>
            <span className="mt-0.5 block text-[15px] leading-snug text-mut">{s.descripcion}</span>
            <span className="mt-2 inline-block rounded-full bg-soft group-has-[:checked]:bg-white px-2.5 py-0.5 text-[13px] font-semibold text-anil">
              {s.precioDesdeCentavos === null
                ? PRECIO_SEGUN_CASA
                : `Desde ${formatoQ(s.precioDesdeCentavos)}`}
            </span>
          </TarjetaRadio>
        ))}
      </div>
    </fieldset>
  )
}
