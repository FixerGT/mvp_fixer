'use client'

import { FIXO_CONFIG, puede, type Solicitud } from '@fixer/domain'
import { useId, useState } from 'react'
import {
  BotonPanel,
  Dialogo,
  ErrorEnLinea,
  PieAcciones,
  claseCampo,
  claseEtiqueta,
} from '@/features/panel-shell/components/ui'
import { useEjecutar } from '@/features/panel-shell/hooks/use-ejecutar'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'

/** Cancelar con motivo obligatorio. Solo antes de que empiece el servicio. */
export function CancelarSolicitud({ s }: { s: Solicitud }) {
  const { actor } = usePanel()
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const [abierto, setAbierto] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [falta, setFalta] = useState(false)
  const id = useId()

  if (!puede(s, 'cancelar', actor.tipo, FIXO_CONFIG).ok) return null

  const cerrar = () => {
    setAbierto(false)
    setMotivo('')
    setFalta(false)
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-dashed border-line px-4 py-3">
      <p className="text-mut">Se puede cancelar mientras el servicio no haya empezado.</p>
      <BotonPanel variante="peligro" onClick={() => setAbierto(true)}>
        Cancelar solicitud
      </BotonPanel>
      <Dialogo
        abierto={abierto}
        alCerrar={cerrar}
        titulo={`Cancelar ${s.codigo}`}
        descripcion="La solicitud queda cancelada y el cliente lo ve en su enlace. Esto no se puede deshacer."
      >
        <form
          noValidate
          onSubmit={async (e) => {
            e.preventDefault()
            if (motivo.trim().length < 3) {
              setFalta(true)
              return
            }
            if (
              await ejecutar(
                { tipo: 'cancelar', motivo: motivo.trim() },
                `${s.codigo} quedó cancelada.`,
              )
            )
              cerrar()
          }}
        >
          <label htmlFor={id} className={claseEtiqueta}>
            Motivo (obligatorio)
          </label>
          <textarea
            id={id}
            rows={3}
            maxLength={300}
            required
            value={motivo}
            aria-invalid={falta || undefined}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej.: El cliente reprogramará para el próximo mes"
            className={claseCampo}
          />
          {falta && <ErrorEnLinea>Escribe el motivo de la cancelación.</ErrorEnLinea>}
          <ErrorEnLinea>{error}</ErrorEnLinea>
          <PieAcciones>
            <BotonPanel onClick={cerrar}>No cancelar</BotonPanel>
            <BotonPanel type="submit" variante="peligro" disabled={ocupado}>
              Cancelar solicitud
            </BotonPanel>
          </PieAcciones>
        </form>
      </Dialogo>
    </div>
  )
}
