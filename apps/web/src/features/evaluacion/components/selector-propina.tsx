'use client'

import { formatoQ, type FixoConfig } from '@fixer/domain'
import { useId } from 'react'
import { PROPINA } from '../content/textos'
import type { EleccionPropina } from '../model/propina'

const claseChip =
  'inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 border-line bg-white px-4 text-[15px] font-semibold text-ink ' +
  'hover:border-anil/50 has-[:checked]:border-anil has-[:checked]:bg-anil-l/60 has-[:checked]:text-anil-d ' +
  'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-coral'

export function SelectorPropina({
  valor,
  onCambiar,
  personal,
  config,
  error,
}: {
  valor: EleccionPropina
  onCambiar: (v: EleccionPropina) => void
  personal: string | null
  config: FixoConfig
  error: string | null
}) {
  const id = useId()
  const p = config.politicas.propina
  const quien = personal ?? PROPINA.tuPersonal
  const con = valor.opcion !== 'sin'

  return (
    <div className="grid gap-3">
      <fieldset>
        <legend className="text-[15px] font-semibold text-ink">
          {PROPINA.leyenda(quien)} <span className="font-normal text-mut">(opcional)</span>
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          <label className={claseChip}>
            <input
              type="radio"
              name={`${id}-propina`}
              className="sr-only"
              checked={valor.opcion === 'sin'}
              onChange={() => onCambiar({ ...valor, opcion: 'sin' })}
            />
            {PROPINA.sin}
          </label>
          {p.sugeridasCentavos.map((c) => (
            <label key={c} className={claseChip}>
              <input
                type="radio"
                name={`${id}-propina`}
                className="sr-only"
                checked={valor.opcion === c}
                onChange={() => onCambiar({ ...valor, opcion: c })}
              />
              {formatoQ(c).replace('.00', '')}
            </label>
          ))}
          <label className={claseChip}>
            <input
              type="radio"
              name={`${id}-propina`}
              className="sr-only"
              checked={valor.opcion === 'otro'}
              onChange={() => onCambiar({ ...valor, opcion: 'otro' })}
            />
            {PROPINA.otro}
          </label>
        </div>
      </fieldset>

      {valor.opcion === 'otro' && (
        <div>
          <label htmlFor={`${id}-monto`} className="block text-[15px] font-semibold text-ink">
            {PROPINA.monto}
          </label>
          <input
            id={`${id}-monto`}
            inputMode="decimal"
            autoComplete="off"
            value={valor.otroMonto}
            onChange={(e) => onCambiar({ ...valor, otroMonto: e.target.value })}
            aria-describedby={`${id}-rango`}
            className="mt-1.5 block w-40 rounded-control border border-line bg-white px-4 py-3 text-base focus:border-anil"
          />
          <p id={`${id}-rango`} className="mt-1 text-sm text-mut">
            {PROPINA.rango(formatoQ(p.minimoCentavos), formatoQ(p.maximoCentavos))}
          </p>
        </div>
      )}

      {con && p.metodos.length > 0 && (
        <fieldset>
          <legend className="text-[15px] font-semibold text-ink">{PROPINA.como}</legend>
          <div className="mt-2 grid gap-2">
            {p.metodos.map((m) => (
              <label
                key={m}
                className="flex min-h-11 cursor-pointer items-start gap-3 rounded-control border border-line px-4 py-3 has-[:checked]:border-anil has-[:checked]:bg-anil-l/40"
              >
                <input
                  type="radio"
                  name={`${id}-metodo`}
                  checked={valor.metodo === m}
                  onChange={() => onCambiar({ ...valor, metodo: m })}
                  className="mt-1 h-4 w-4 accent-[var(--anil)]"
                />
                <span>
                  <span className="block font-semibold">{PROPINA.metodo[m]}</span>
                  <span className="text-sm text-mut">{PROPINA.ayudaMetodo[m](quien)}</span>
                </span>
              </label>
            ))}
          </div>
          {p.porcentajeParaPersonal === 100 && <p className="mt-2 text-sm text-mut">{PROPINA.todaPara(quien)}</p>}
        </fieldset>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-coral-d">
          {error}
        </p>
      )}
    </div>
  )
}
