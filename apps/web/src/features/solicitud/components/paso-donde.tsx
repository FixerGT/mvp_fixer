'use client'

import type { Direccion } from '@fixer/domain'
import { ResumenDireccion } from '@/features/cuenta/components/resumen-direccion'
import { DIRECCION_EN_SOLICITUD } from '../content/textos'
import { idCampo, type Borrador, type Errores } from '../model/borrador'
import { modoLugar } from '../model/con-cuenta'
import { CamposLugar } from './campos-lugar'
import { Campo, MensajeError, TarjetaRadio, claseEntrada } from './controles'

const OTRA = '__otra__'

export function PasoDonde({
  borrador,
  errores,
  actualizar,
  direcciones,
}: {
  borrador: Borrador
  errores: Errores
  actualizar: (cambio: (b: Borrador) => Borrador) => void
  /** Direcciones guardadas del cliente. null = pide sin cuenta. */
  direcciones: readonly Direccion[] | null
}) {
  if (!direcciones) {
    return (
      <div className="grid gap-4">
        <CamposLugar valor={borrador} errores={errores} actualizar={actualizar} />
      </div>
    )
  }

  const modo = modoLugar(borrador, direcciones)
  const idSelector = idCampo('direccionId')
  const elegida = modo === 'guardada' ? borrador.direccionId : modo === 'nueva' ? OTRA : null

  return (
    <div className="grid gap-4">
      {direcciones.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-[15px] font-semibold text-ink">
            {DIRECCION_EN_SOLICITUD.elegir}
          </legend>
          <div className="grid gap-3">
            {direcciones.map((d, i) => (
              <TarjetaRadio
                key={d.id}
                id={i === 0 ? idSelector : undefined}
                nombre="direccion-guardada"
                valor={d.id}
                marcada={elegida === d.id}
                onElegir={(id) =>
                  actualizar((b) => ({ ...b, direccionId: id, otraDireccion: false }))
                }
                error={errores.direccionId}
                errorId={`${idSelector}-error`}
              >
                <ResumenDireccion direccion={d} />
              </TarjetaRadio>
            ))}
            <TarjetaRadio
              nombre="direccion-guardada"
              valor={OTRA}
              marcada={elegida === OTRA}
              onElegir={() => actualizar((b) => ({ ...b, otraDireccion: true }))}
              error={errores.direccionId}
              errorId={`${idSelector}-error`}
            >
              <span className="block text-[17px] font-bold text-ink">
                {DIRECCION_EN_SOLICITUD.otra}
              </span>
              <span className="block text-[15px] text-mut">{DIRECCION_EN_SOLICITUD.otraAyuda}</span>
            </TarjetaRadio>
          </div>
          <MensajeError id={idSelector} error={errores.direccionId} />
        </fieldset>
      )}

      {modo === 'nueva' && (
        <>
          <CamposLugar valor={borrador} errores={errores} actualizar={actualizar} />
          <GuardarDireccion borrador={borrador} errores={errores} actualizar={actualizar} />
        </>
      )}
    </div>
  )
}

/** "Guardar en mis direcciones" con su nombre ("Casa", "Oficina"). */
function GuardarDireccion({
  borrador,
  errores,
  actualizar,
}: {
  borrador: Borrador
  errores: Errores
  actualizar: (cambio: (b: Borrador) => Borrador) => void
}) {
  const id = idCampo('guardarDireccion')
  return (
    <section
      aria-labelledby="titulo-guardar"
      className="grid gap-4 rounded-card border border-line bg-white p-5"
    >
      <h2 id="titulo-guardar" className="sr-only">
        {DIRECCION_EN_SOLICITUD.guardar}
      </h2>
      <div className="flex gap-3">
        <input
          id={id}
          type="checkbox"
          checked={borrador.guardarDireccion}
          onChange={(e) => actualizar((b) => ({ ...b, guardarDireccion: e.target.checked }))}
          aria-describedby={`${id}-detalle`}
          className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-anil"
        />
        <div className="text-[15px]">
          <label htmlFor={id} className="cursor-pointer font-semibold text-ink">
            {DIRECCION_EN_SOLICITUD.guardar}
          </label>
          <p id={`${id}-detalle`} className="mt-0.5 text-sm text-mut">
            {DIRECCION_EN_SOLICITUD.guardarAyuda}
          </p>
        </div>
      </div>

      {borrador.guardarDireccion && (
        <Campo
          id={idCampo('aliasDireccion')}
          etiqueta={DIRECCION_EN_SOLICITUD.alias}
          ayuda={DIRECCION_EN_SOLICITUD.aliasAyuda}
          error={errores.aliasDireccion}
        >
          {(p) => (
            <input
              {...p}
              type="text"
              value={borrador.aliasDireccion}
              onChange={(e) => actualizar((b) => ({ ...b, aliasDireccion: e.target.value }))}
              maxLength={40}
              className={claseEntrada}
            />
          )}
        </Campo>
      )}
    </section>
  )
}
