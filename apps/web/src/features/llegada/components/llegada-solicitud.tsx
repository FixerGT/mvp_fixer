'use client'

import { FIXO_CONFIG, puede, type Solicitud } from '@fixer/domain'
import { useId, useState } from 'react'
import {
  BotonPanel,
  Dialogo,
  ErrorEnLinea,
  Pendiente,
  PieAcciones,
  Seccion,
  claseCampo,
  claseEtiqueta,
} from '@/features/panel-shell/components/ui'
import { useEjecutar } from '@/features/panel-shell/hooks/use-ejecutar'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { situacionLlegada, textoIntentos } from '../model/llegada'

const MOTIVO_MINIMO = 3

/**
 * Mientras se espera la llegada. El equipo nunca ve el QR ni el código (las lecturas vienen
 * enmascaradas): así nadie puede marcar una llegada sin que el cliente estuviera.
 */
export function LlegadaSolicitud({ s, principal }: { s: Solicitud; principal: boolean }) {
  const { actor } = usePanel()
  const situacion = situacionLlegada(s)
  if (situacion === 'no_aplica') return null

  const intentos = textoIntentos(s.verificacion.intentosFallidos, FIXO_CONFIG)
  const manual = puede(s, 'registrar_llegada_manual', actor.tipo, FIXO_CONFIG).ok

  return (
    <Seccion id="llegada" titulo="Llegada">
      {situacion === 'bloqueada' ? (
        <div role="status" className="rounded-control bg-coral-l px-3 py-2 text-coral-d">
          <p className="font-semibold">Código de llegada bloqueado por intentos fallidos</p>
          <p>Llama al cliente. Si confirma que la persona llegó, regístralo a mano.</p>
        </div>
      ) : (
        <Pendiente>
          Esperando a que la persona confirme con el QR o el código del cliente, o marque que no
          hay nadie.
        </Pendiente>
      )}
      {intentos && <p className="mt-2 text-[12.5px] font-medium text-coral-d">{intentos}</p>}
      <p className="mt-2 text-[12.5px] text-mut">
        El QR y el código solo los tiene el cliente. El equipo no los ve.
      </p>
      {manual && <LlegadaManual s={s} principal={principal} />}
    </Seccion>
  )
}

function LlegadaManual({ s, principal }: { s: Solicitud; principal: boolean }) {
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const [abierto, setAbierto] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [falta, setFalta] = useState(false)
  const id = useId()
  const idAyuda = `${id}-ayuda`

  const cerrar = () => {
    setAbierto(false)
    setMotivo('')
    setFalta(false)
  }

  return (
    <div className="mt-3 flex justify-end">
      <BotonPanel variante={principal ? 'principal' : 'secundario'} onClick={() => setAbierto(true)}>
        Registrar llegada a mano
      </BotonPanel>
      <Dialogo
        abierto={abierto}
        alCerrar={cerrar}
        titulo={`Registrar llegada a mano · ${s.codigo}`}
        descripcion="Úsalo solo si el cliente confirmó por llamada que la persona llegó. Solo el día del servicio."
      >
        <form
          noValidate
          onSubmit={async (e) => {
            e.preventDefault()
            if (motivo.trim().length < MOTIVO_MINIMO) {
              setFalta(true)
              return
            }
            const ok = await ejecutar(
              { tipo: 'registrar_llegada_manual', motivo: motivo.trim() },
              'Llegada registrada. El servicio quedó en curso.',
            )
            if (ok) cerrar()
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
            aria-describedby={idAyuda}
            onChange={(e) => {
              setMotivo(e.target.value)
              setFalta(false)
            }}
            placeholder="Ej.: El cliente confirmó por llamada que Rosa llegó"
            className={claseCampo}
          />
          <p id={idAyuda} className="mt-1 text-[12.5px] text-mut">
            Queda en la bitácora con tu nombre.
          </p>
          {falta && <ErrorEnLinea>Escribe el motivo.</ErrorEnLinea>}
          <ErrorEnLinea>{error}</ErrorEnLinea>
          <PieAcciones>
            <BotonPanel onClick={cerrar}>Cancelar</BotonPanel>
            <BotonPanel type="submit" variante="principal" disabled={ocupado}>
              Registrar llegada
            </BotonPanel>
          </PieAcciones>
        </form>
      </Dialogo>
    </div>
  )
}
