'use client'

import { FIXO_CONFIG, accionSchema, vistaCancelacion, type DestinoDevolucion, type Solicitud } from '@fixer/domain'
import { useRef, useState } from 'react'
import { useAccionCliente } from '@/features/seguimiento/hooks/use-seguimiento'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { CANCELAR, CAMBIOS } from '../content/textos'
import { textoCancelacion, type TextoPolitica } from '../model/politica'
import { CajaPolitica } from './caja-politica'

/**
 * Enlace secundario que abre un diálogo nativo para cancelar con motivo obligatorio. Antes de
 * confirmar muestra la política: hasta cuándo es sin cargo o cuánto cuesta cancelar ahora.
 */
export function DialogoCancelar({ solicitud }: { solicitud: Solicitud }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const { ejecutar, enviando, error, limpiarError } = useAccionCliente(solicitud)
  const [motivo, setMotivo] = useState('')
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null)
  const [politica, setPolitica] = useState<TextoPolitica | null>(null)
  const [eligeDestino, setEligeDestino] = useState(false)
  const [destino, setDestino] = useState<DestinoDevolucion>('reembolso')

  function abrir() {
    setMotivo('')
    setErrorMotivo(null)
    limpiarError()
    // La política se calcula al abrir: es lo que pasaría si confirma en este momento.
    const ahora = new Date().toISOString()
    const vista = vistaCancelacion(solicitud, 'cliente', ahora, FIXO_CONFIG)
    setPolitica(textoCancelacion(vista, ahora, FIXO_CONFIG))
    setEligeDestino(vista.eligeDestino)
    setDestino('reembolso')
    dialogo.current?.showModal()
  }

  async function confirmar() {
    const accion = { tipo: 'cancelar' as const, motivo, ...(eligeDestino ? { destino } : {}) }
    const r = accionSchema.safeParse(accion)
    if (!r.success) {
      setErrorMotivo(r.error.issues[0]?.message ?? 'Escribe el motivo')
      document.getElementById('motivo-cancelacion')?.focus()
      return
    }
    if (await ejecutar(accion)) dialogo.current?.close()
  }

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className="inline-flex min-h-11 items-center justify-center px-2 text-[15px] font-semibold text-coral-d underline underline-offset-4 hover:no-underline"
      >
        {CAMBIOS.cancelar}
      </button>

      <dialog
        ref={dialogo}
        aria-labelledby="cancelar-titulo"
        aria-describedby="cancelar-politica"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-card bg-white p-0 text-left font-ui text-ink shadow-float backdrop:bg-ink/50"
      >
        <form
          method="dialog"
          className="p-6"
          onSubmit={(e) => {
            e.preventDefault()
            void confirmar()
          }}
        >
          <h2 id="cancelar-titulo" className="font-ui text-xl font-bold tracking-tight">
            {CANCELAR.titulo}
          </h2>
          {politica && (
            <div className="mt-3">
              <CajaPolitica texto={politica} id="cancelar-politica" />
            </div>
          )}
          {eligeDestino && (
            <fieldset className="mt-4">
              <legend className="text-[15px] font-semibold">¿Cómo quieres tu devolución?</legend>
              {(
                [
                  ['reembolso', 'A mi tarjeta'],
                  ['credito', 'Como saldo a favor para otra reserva'],
                ] as const
              ).map(([valor, etiqueta]) => (
                <label key={valor} className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
                  <input type="radio" name="destino" checked={destino === valor} onChange={() => setDestino(valor)} />
                  {etiqueta}
                </label>
              ))}
            </fieldset>
          )}
          <p className="mt-4 text-[15px] text-mut">{CANCELAR.texto}</p>

          <label htmlFor="motivo-cancelacion" className="mt-2 block text-[15px] font-semibold">
            {CANCELAR.motivo}
          </label>
          <textarea
            id="motivo-cancelacion"
            rows={3}
            maxLength={300}
            value={motivo}
            onChange={(e) => {
              setMotivo(e.target.value)
              if (errorMotivo) setErrorMotivo(null)
            }}
            aria-invalid={Boolean(errorMotivo)}
            aria-describedby={errorMotivo ? 'motivo-cancelacion-error' : undefined}
            className="mt-1.5 block w-full resize-y rounded-control border border-line bg-white px-4 py-3 text-base focus:border-anil aria-[invalid=true]:border-coral-d"
          />
          {errorMotivo && (
            <p id="motivo-cancelacion-error" className="mt-2 text-sm font-medium text-coral-d">
              {errorMotivo}
            </p>
          )}
          <Alerta mensaje={error} className="mt-3" />

          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <Boton type="submit" variante="peligro" disabled={enviando} aria-busy={enviando}>
              {enviando ? CANCELAR.enviando : politica?.conCargo ? CANCELAR.confirmarConCargo : CANCELAR.confirmar}
            </Boton>
            <Boton variante="fantasma" onClick={() => dialogo.current?.close()} className="sm:order-first">
              {CANCELAR.volver}
            </Boton>
          </div>
        </form>
      </dialog>
    </>
  )
}
