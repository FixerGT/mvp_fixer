'use client'

import { formatoQ, type ServicioCatalogo } from '@fixer/domain'
import { PRECIO_SEGUN_CASA } from '../content/textos'
import { cambiarBase, agregarExtra, quitarExtra, idCampo, servicioBaseId, type Borrador, type Errores } from '../model/borrador'
import { MensajeError, TarjetaRadio } from './controles'

export function PasoServicio({
  borrador,
  errores,
  servicios,
  onCambiar,
  onPatio,
}: {
  borrador: Borrador
  errores: Errores
  servicios: ServicioCatalogo[] | undefined
  onCambiar: (items: Borrador['items']) => void
  onPatio?: (patio: boolean) => void
}) {
  const id = idCampo('items')
  const error = errores.items
  const baseId = servicioBaseId(borrador.items, servicios ?? [])

  if (!servicios) {
    return (
      <div className="grid gap-3" aria-busy="true" aria-label="Cargando servicios">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-card bg-soft" />
        ))}
      </div>
    )
  }

  const bases = servicios.filter((s) => s.tipo === 'base' && s.activo)
  const extras = servicios.filter((s) => s.tipo === 'extra' && s.activo)

  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="mb-3 text-[15px] font-semibold text-ink">Servicio base</legend>
        <MensajeError id={id} error={error} />
        <div className="grid gap-3">
          {bases.map((s, i) => (
            <TarjetaRadio
              key={s.id}
              id={i === 0 ? id : undefined}
              nombre="base"
              valor={s.id}
              marcada={baseId === s.id}
              onElegir={(v) => onCambiar(cambiarBase(borrador.items, v))}
              error={error}
              errorId={`${id}-error`}
            >
              <span className="block text-[17px] font-bold text-ink">{s.nombre}</span>
              <span className="mt-0.5 block text-[15px] leading-snug text-mut">{s.descripcion}</span>
              <span className="mt-2 inline-block rounded-full bg-soft group-has-[:checked]:bg-white px-2.5 py-0.5 text-[13px] font-semibold text-anil">
                {s.precioDesdeCentavos === null ? PRECIO_SEGUN_CASA : `Desde ${formatoQ(s.precioDesdeCentavos)}`}
              </span>
            </TarjetaRadio>
          ))}
        </div>
      </fieldset>
      {onPatio && ['cocina-banos', 'express', 'esencial'].includes(baseId) && (
        <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-card border border-line bg-white p-4 has-[:checked]:border-anil has-[:checked]:ring-2 has-[:checked]:ring-anil/30">
          <input
            type="checkbox"
            checked={borrador.patio}
            onChange={(e) => onPatio(e.target.checked)}
            className="mt-1 size-4 rounded border-line"
          />
          <span className="min-w-0">
            <span className="block font-semibold text-ink">Limpieza de patio</span>
            <span className="mt-0.5 block text-[14px] text-mut">Hasta 20 m². Se suma al precio.</span>
          </span>
        </label>
      )}
      {baseId && extras.length > 0 && (
        <fieldset>
          <legend className="mb-3 text-[15px] font-semibold text-ink">Extras (opcional)</legend>
          <div className="grid gap-2">
            {extras.map((s) => {
              const marcado = borrador.items.some((i) => i.servicioId === s.id)
              return (
                <label
                  key={s.id}
                  className="flex min-h-12 cursor-pointer items-start gap-3 rounded-card border border-line bg-white p-4 has-[:checked]:border-anil has-[:checked]:ring-2 has-[:checked]:ring-anil/30"
                >
                  <input
                    type="checkbox"
                    checked={marcado}
                    onChange={() =>
                      onCambiar(
                        marcado ? quitarExtra(borrador.items, s.id) : agregarExtra(borrador.items, s.id),
                      )
                    }
                    className="mt-1 size-4 rounded border-line"
                  />
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink">{s.nombre}</span>
                    <span className="mt-0.5 block text-[14px] text-mut">
                      {s.precioDesdeCentavos === null
                        ? 'Precio por confirmar'
                        : `Desde ${formatoQ(s.precioDesdeCentavos)}`}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>
      )}
    </div>
  )
}