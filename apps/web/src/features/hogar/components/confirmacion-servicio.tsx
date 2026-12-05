'use client'

import {
  FIXO_CONFIG,
  formatoFechaHora,
  formatoQ,
  puede,
  type Proveedor,
  type Solicitud,
} from '@fixer/domain'
import { useRef, useState } from 'react'
import { useAccionCliente } from '@/features/seguimiento/hooks/use-seguimiento'
import { nombreDePila } from '@/features/seguimiento/model/seguimiento'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { Seccion } from '@/shared/ui/seccion'

export function ConfirmacionServicio({
  solicitud: s,
  proveedor,
}: {
  solicitud: Solicitud
  proveedor: Proveedor | undefined
}) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const { ejecutar, enviando, error, limpiarError } = useAccionCliente(s)
  const [efectivo, setEfectivo] = useState(
    s.verificacion.salida?.cobroEfectivoCentavos != null
      ? String(s.verificacion.salida.cobroEfectivoCentavos / 100)
      : '',
  )
  const [motivo, setMotivo] = useState<'no_llego' | 'incompleto' | 'dano' | 'cobro' | 'otro'>('incompleto')
  const [detalle, setDetalle] = useState('')
  const [errorForm, setErrorForm] = useState<string | null>(null)
  const fotosAntes = s.verificacion.fotos.filter((f) => f.momento === 'antes')
  const fotosDespues = s.verificacion.fotos.filter((f) => f.momento === 'despues')
  const ventana = s.verificacion.ventanaHasta
  const esEfectivo = s.metodoPago === 'efectivo'

  async function confirmar() {
    const accion = {
      tipo: 'confirmar_servicio' as const,
      efectivoDeclaradoCentavos:
        esEfectivo && efectivo.trim()
          ? Math.round(parseFloat(efectivo.replace(',', '.')) * 100)
          : undefined,
    }
    if (esEfectivo && !accion.efectivoDeclaradoCentavos) {
      setErrorForm('Escribe cuánto pagaste.')
      return
    }
    await ejecutar(accion)
  }

  function abrirProblema() {
    setDetalle('')
    setErrorForm(null)
    limpiarError()
    dialogo.current?.showModal()
  }

  async function enviarReclamo() {
    if (detalle.trim().length < 10) {
      setErrorForm('Cuéntanos qué pasó (mínimo 10 caracteres).')
      return
    }
    if (await ejecutar({ tipo: 'abrir_disputa', motivo, detalle: detalle.trim() })) {
      dialogo.current?.close()
    }
  }

  if (!puede(s, 'confirmar_servicio', 'cliente', FIXO_CONFIG).ok && !puede(s, 'abrir_disputa', 'cliente', FIXO_CONFIG).ok) {
    return null
  }

  return (
    <>
      <Seccion className="p-6">
        <h2 className="font-head text-[24px] font-bold text-ink">¿Todo bien?</h2>
        {proveedor && (
          <p className="mt-2 text-[15px] text-mut">
            {nombreDePila(proveedor.nombre)} terminó la limpieza.
          </p>
        )}
        {(fotosAntes.length > 0 || fotosDespues.length > 0) && (
          <div className="mt-6 grid grid-cols-3 gap-2">
            {[...fotosAntes.slice(0, 3), ...fotosDespues.slice(0, 3)].map((f) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={f.id}
                src={f.miniatura}
                alt=""
                className="aspect-square w-full rounded-control object-cover"
              />
            ))}
          </div>
        )}
        {ventana && (
          <p className="mt-4 text-[14px] text-mut">
            Si no nos dices nada, lo damos por bueno el {formatoFechaHora(ventana)}.
          </p>
        )}
        {esEfectivo && (
          <label className="mt-4 block space-y-1">
            <span className="text-[14px] font-semibold text-mut">¿Cuánto pagaste?</span>
            <input
              type="text"
              inputMode="decimal"
              value={efectivo}
              onChange={(e) => setEfectivo(e.target.value)}
              placeholder={
                s.verificacion.salida?.cobroEfectivoCentavos != null
                  ? formatoQ(s.verificacion.salida.cobroEfectivoCentavos).replace('Q', '')
                  : ''
              }
              className="min-h-12 w-full rounded-control border border-line px-3 text-[15px]"
            />
          </label>
        )}
        <Alerta mensaje={error ?? errorForm} className="mt-4" />
        <div className="mt-6 space-y-3">
          <Boton type="button" disabled={enviando} onClick={() => void confirmar()} className="w-full">
            {enviando ? 'Enviando…' : 'Todo bien'}
          </Boton>
          <Boton type="button" variante="secundario" onClick={abrirProblema} className="w-full">
            Tengo un problema
          </Boton>
        </div>
      </Seccion>

      <dialog
        ref={dialogo}
        aria-labelledby="problema-titulo"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-card bg-white p-0 text-left font-ui shadow-float backdrop:bg-ink/50"
      >
        <form
          method="dialog"
          className="space-y-4 p-6"
          onSubmit={(e) => {
            e.preventDefault()
            void enviarReclamo()
          }}
        >
          <h2 id="problema-titulo" className="font-head text-[22px] font-bold">
            Cuéntanos qué pasó
          </h2>
          <label className="block space-y-1">
            <span className="text-[14px] font-semibold text-mut">Motivo</span>
            <select
              value={motivo}
              onChange={(e) => setMotivo(e.target.value as typeof motivo)}
              className="min-h-12 w-full rounded-control border border-line px-3"
            >
              <option value="incompleto">Quedó incompleto</option>
              <option value="no_llego">No llegó / no fue él</option>
              <option value="dano">Algo se dañó</option>
              <option value="cobro">Problema con el cobro</option>
              <option value="otro">Otro</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[14px] font-semibold text-mut">Detalle</span>
            <textarea
              required
              rows={4}
              value={detalle}
              onChange={(e) => setDetalle(e.target.value)}
              className="w-full rounded-control border border-line px-3 py-2 text-[15px]"
            />
          </label>
          <Alerta mensaje={error ?? errorForm} />
          <div className="flex flex-wrap gap-2">
            <Boton type="submit" disabled={enviando}>
              Enviar reclamo
            </Boton>
            <Boton type="button" variante="secundario" onClick={() => dialogo.current?.close()}>
              Cancelar
            </Boton>
          </div>
        </form>
      </dialog>
    </>
  )
}