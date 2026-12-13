'use client'

import {
  FECHA_RE,
  FIXO_CONFIG,
  TURNOS_BASE,
  formatoFechaServicio,
  vistaReprogramacion,
  type Solicitud,
  type TurnoId,
  type VistaReprogramacion,
} from '@fixer/domain'
import { useRef, useState } from 'react'
import { useAccionCliente } from '@/features/seguimiento/hooks/use-seguimiento'
import { TarjetaRadio, claseEntrada } from '@/features/solicitud/components/controles'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { CAMBIOS, REPROGRAMAR } from '../content/textos'
import { textoReprogramacion, type TextoPolitica } from '../model/politica'
import { CajaPolitica } from './caja-politica'

/**
 * Cambiar el día y el turno desde el servicio. Antes de confirmar dice hasta cuándo se puede,
 * cuántos cambios quedan y qué pasa con la persona asignada.
 */
export function DialogoReprogramar({ solicitud: s, personal }: { solicitud: Solicitud; personal: string | null }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const { ejecutar, enviando, error, limpiarError } = useAccionCliente(s)
  const [fecha, setFecha] = useState(s.fecha)
  const [turno, setTurno] = useState<TurnoId>(s.turno)
  const [motivo, setMotivo] = useState('')
  const [vista, setVista] = useState<{ v: VistaReprogramacion; texto: TextoPolitica } | null>(null)

  function abrir() {
    const ahora = new Date().toISOString()
    const v = vistaReprogramacion(s, 'cliente', ahora, FIXO_CONFIG)
    setVista({ v, texto: textoReprogramacion(v, ahora) })
    setFecha(s.fecha)
    setTurno(s.turno)
    setMotivo('')
    limpiarError()
    dialogo.current?.showModal()
  }

  async function confirmar() {
    if (await ejecutar({ tipo: 'reprogramar', fecha, turno, motivo })) dialogo.current?.close()
  }

  const rango = vista?.v.rango
  const fechaValida = FECHA_RE.test(fecha)

  return (
    <>
      <Boton variante="secundario" onClick={abrir} className="w-full">
        {CAMBIOS.cambiarFecha}
      </Boton>

      <dialog
        ref={dialogo}
        aria-labelledby="reprogramar-titulo"
        aria-describedby="reprogramar-politica"
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-card bg-white p-0 text-left font-ui text-ink shadow-float backdrop:bg-ink/50"
      >
        <form
          method="dialog"
          className="grid gap-4 p-6"
          onSubmit={(e) => {
            e.preventDefault()
            void confirmar()
          }}
        >
          <h2 id="reprogramar-titulo" className="font-ui text-xl font-bold tracking-tight">
            {REPROGRAMAR.titulo}
          </h2>
          {vista && <CajaPolitica texto={vista.texto} id="reprogramar-politica" />}

          {vista?.v.puede && (
            <>
              <div>
                <label htmlFor="nueva-fecha" className="block text-[15px] font-semibold">
                  {REPROGRAMAR.fecha}
                </label>
                <input
                  id="nueva-fecha"
                  type="date"
                  min={rango?.desde}
                  max={rango?.hasta}
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className={`mt-1.5 ${claseEntrada}`}
                />
                {fechaValida && (
                  <p className="mt-2 text-sm font-medium text-anil first-letter:uppercase">
                    {formatoFechaServicio(fecha)}
                  </p>
                )}
              </div>
              <fieldset>
                <legend className="mb-1.5 text-[15px] font-semibold">{REPROGRAMAR.turno}</legend>
                <div className="grid grid-cols-2 gap-3">
                  {TURNOS_BASE.map((t) => (
                    <TarjetaRadio
                      key={t.id}
                      nombre="nuevo-turno"
                      valor={t.id}
                      marcada={turno === t.id}
                      onElegir={(v) => setTurno(v as TurnoId)}
                      errorId="nuevo-turno-error"
                      compacta
                    >
                      <span className="block font-bold">{t.nombre}</span>
                      <span className="text-[13px] text-mut">
                        {t.inicio}–{t.fin}
                      </span>
                    </TarjetaRadio>
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor="motivo-reprogramar" className="block text-[15px] font-semibold">
                  {REPROGRAMAR.motivo} <span className="font-normal text-mut">{REPROGRAMAR.opcional}</span>
                </label>
                <textarea
                  id="motivo-reprogramar"
                  rows={2}
                  maxLength={300}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  className="mt-1.5 block w-full resize-y rounded-control border border-line bg-white px-4 py-3 text-base focus:border-anil"
                />
              </div>
              <p className="text-[15px] text-mut">
                {s.proveedorId && personal ? REPROGRAMAR.conPersona(personal) : REPROGRAMAR.sinPersona}
              </p>
            </>
          )}
          <Alerta mensaje={error} />

          <div className="grid gap-2 sm:grid-cols-2">
            {vista?.v.puede && (
              <Boton type="submit" variante="principal" disabled={enviando} aria-busy={enviando}>
                {enviando ? REPROGRAMAR.enviando : REPROGRAMAR.confirmar}
              </Boton>
            )}
            <Boton
              variante="fantasma"
              onClick={() => dialogo.current?.close()}
              className={vista?.v.puede ? 'sm:order-first' : 'sm:col-span-2'}
            >
              {REPROGRAMAR.volver}
            </Boton>
          </div>
        </form>
      </dialog>
    </>
  )
}
