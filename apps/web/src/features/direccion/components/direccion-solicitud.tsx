'use client'

import { FIXO_CONFIG, puede, type MetodoVerificacionDireccion, type Solicitud } from '@fixer/domain'
import { useId, useState } from 'react'
import { ETIQUETA_VERIFICACION } from '@/features/bitacora/model/cambios'
import { DetalleVerificacion } from '@/features/clientes/components/verificacion'
import {
  BotonPanel,
  ErrorEnLinea,
  Pendiente,
  Seccion,
  claseCampo,
  claseEtiqueta,
} from '@/features/panel-shell/components/ui'
import { useEjecutar } from '@/features/panel-shell/hooks/use-ejecutar'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'

const METODOS: Array<{ valor: MetodoVerificacionDireccion; ayuda: string }> = [
  { valor: 'llamada', ayuda: 'Confirmaste la dirección y las referencias.' },
  { valor: 'whatsapp_foto', ayuda: 'Mandó una foto de la fachada.' },
  { valor: 'servicio_previo', ayuda: 'Ya fuimos a esa casa antes.' },
]

/** Que la dirección existe y es del cliente. Sin verificar no se asigna personal (configurable). */
export function DireccionSolicitud({ s, principal }: { s: Solicitud; principal: boolean }) {
  const { actor } = usePanel()
  const permiso = puede(s, 'verificar_direccion', actor.tipo, FIXO_CONFIG)
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const [metodo, setMetodo] = useState<MetodoVerificacionDireccion>('llamada')
  const [nota, setNota] = useState('')
  const idNota = useId()
  const v = s.direccionVerificada

  return (
    <Seccion id="direccion" titulo="Dirección">
      {v ? (
        <div className="rounded-control bg-ok-l px-3 py-2">
          <p className="font-semibold text-ok">Verificada</p>
          <DetalleVerificacion v={v} />
        </div>
      ) : (
        <div className="rounded-control bg-sol-l px-3 py-2 text-sol-d">
          <p className="font-semibold">Sin verificar</p>
          {FIXO_CONFIG.exigirDireccionVerificada && (
            <p>No se puede asignar personal hasta verificarla.</p>
          )}
        </div>
      )}

      {!v && !permiso.ok && (
        <div className="mt-2">
          <Pendiente>{s.estado === 'cancelada' ? 'No aplica.' : permiso.error.mensaje}</Pendiente>
        </div>
      )}

      {!v && permiso.ok && (
        <form
          className="mt-3 space-y-3"
          onSubmit={async (e) => {
            e.preventDefault()
            const ok = await ejecutar(
              { tipo: 'verificar_direccion', metodo, nota: nota.trim() },
              'Dirección verificada.',
            )
            if (ok) setNota('')
          }}
        >
          <fieldset>
            <legend className={claseEtiqueta}>Cómo la verificaste</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {METODOS.map((m) => (
                <label
                  key={m.valor}
                  className={`flex cursor-pointer gap-2 rounded-control border px-3 py-2 has-focus-visible:outline-3 has-focus-visible:outline-coral ${
                    metodo === m.valor ? 'border-anil bg-cielo' : 'border-line hover:bg-soft'
                  }`}
                >
                  <input
                    type="radio"
                    name={`metodo-direccion-${s.id}`}
                    value={m.valor}
                    checked={metodo === m.valor}
                    onChange={() => setMetodo(m.valor)}
                    className="mt-0.5 h-4 w-4 accent-anil"
                  />
                  <span>
                    <span className="block font-semibold">{ETIQUETA_VERIFICACION[m.valor]}</span>
                    <span className="block text-[12px] text-mut">{m.ayuda}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor={idNota} className={claseEtiqueta}>
              Nota
            </label>
            <textarea
              id={idNota}
              rows={2}
              maxLength={300}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Ej.: Confirmó el portón negro y la casa de dos niveles"
              className={claseCampo}
            />
          </div>
          {s.clienteId && s.direccionId && (
            <p className="text-[12.5px] text-mut">
              También queda verificada en las direcciones guardadas del cliente.
            </p>
          )}
          <ErrorEnLinea>{error}</ErrorEnLinea>
          <div className="flex justify-end">
            <BotonPanel
              type="submit"
              variante={principal ? 'principal' : 'secundario'}
              disabled={ocupado}
            >
              Verificar dirección
            </BotonPanel>
          </div>
        </form>
      )}
    </Seccion>
  )
}
