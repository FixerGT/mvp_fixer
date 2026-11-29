'use client'

import {
  FIXO_CONFIG,
  cotizacionVigente,
  formatoFechaHora,
  formatoQ,
  puede,
  type Solicitud,
} from '@fixer/domain'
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
import { leerMonto } from '../model/monto'

/** Cotización con historial de versiones: solo la última está vigente. */
export function Cotizacion({ s, principal }: { s: Solicitud; principal: boolean }) {
  const { actor } = usePanel()
  const puedeCotizar = puede(s, 'cotizar', actor.tipo, FIXO_CONFIG)
  const puedeAceptar = puede(s, 'aceptar_cotizacion', actor.tipo, FIXO_CONFIG).ok
  const vigente = cotizacionVigente(s)
  const [editando, setEditando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const aceptar = useEjecutar(s.id)

  const formularioVisible = puedeCotizar.ok && (s.cotizaciones.length === 0 || editando)
  const versiones = [...s.cotizaciones].reverse()

  return (
    <Seccion
      id="cotizacion"
      titulo="Cotización"
      acciones={
        puedeCotizar.ok && s.cotizaciones.length > 0 ? (
          <BotonPanel
            variante="fantasma"
            onClick={() => setEditando((v) => !v)}
            aria-expanded={editando}
          >
            {editando ? 'No cambiar' : 'Cambiar cotización'}
          </BotonPanel>
        ) : undefined
      }
    >
      {formularioVisible && (
        <FormularioCotizacion
          s={s}
          principal={principal}
          siguienteVersion={(s.cotizaciones.at(-1)?.version ?? 0) + 1}
          alTerminar={() => setEditando(false)}
        />
      )}

      {versiones.length === 0 && !formularioVisible && <Pendiente>Sin cotización.</Pendiente>}

      {versiones.length > 0 && (
        <ol
          className={`space-y-2 ${formularioVisible ? 'mt-4' : ''}`}
          aria-label="Versiones de la cotización"
        >
          {versiones.map((c) => (
            <li
              key={c.version}
              className={`rounded-control border px-3 py-2 ${c.vigente ? 'border-anil/40 bg-cielo' : 'border-line opacity-70'}`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p>
                  <span className="text-mut">v{c.version} · </span>
                  <span
                    className={`text-[15px] font-semibold tabular-nums ${c.vigente ? '' : 'line-through'}`}
                  >
                    {formatoQ(c.montoCentavos)}
                  </span>
                  {c.vigente ? (
                    <span className="ml-2 rounded-full bg-anil px-2 py-0.5 text-[11.5px] font-semibold text-white">
                      Vigente
                    </span>
                  ) : (
                    <span className="ml-2 text-[12px] text-mut">Reemplazada</span>
                  )}
                  {c.aceptadaEn && (
                    <span className="ml-2 rounded-full bg-ok-l px-2 py-0.5 text-[11.5px] font-semibold text-ok">
                      Aceptada
                    </span>
                  )}
                </p>
                <p className="text-[12px] text-mut">
                  {c.creadaPor.nombre} ·{' '}
                  <time dateTime={c.creadaEn}>{formatoFechaHora(c.creadaEn)}</time>
                </p>
              </div>
              <p className={`mt-0.5 ${c.vigente ? '' : 'text-mut line-through'}`}>{c.detalle}</p>
            </li>
          ))}
        </ol>
      )}

      {!puedeCotizar.ok && vigente && ['cotizada', 'confirmada'].includes(s.estado) && (
        <p className="mt-2 text-[12.5px] text-mut">{puedeCotizar.error.mensaje}</p>
      )}

      {puedeAceptar && vigente && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-control bg-soft px-3 py-2">
          <p className="text-mut">¿El cliente aceptó por WhatsApp?</p>
          <BotonPanel onClick={() => setConfirmar(true)}>
            Marcar como aceptada por el cliente
          </BotonPanel>
        </div>
      )}
      <ErrorEnLinea>{aceptar.error}</ErrorEnLinea>

      {vigente && (
        <Dialogo
          abierto={confirmar}
          alCerrar={() => setConfirmar(false)}
          titulo="Marcar como aceptada"
          descripcion={
            <>
              Confirma que el cliente aceptó la versión {vigente.version} por{' '}
              <strong className="text-ink">{formatoQ(vigente.montoCentavos)}</strong>. La solicitud
              pasa a confirmada y queda en la bitácora a tu nombre.
            </>
          }
        >
          <PieAcciones>
            <BotonPanel onClick={() => setConfirmar(false)}>Cancelar</BotonPanel>
            <BotonPanel
              variante="principal"
              disabled={aceptar.ocupado}
              onClick={async () => {
                await aceptar.ejecutar(
                  { tipo: 'aceptar_cotizacion', version: vigente.version },
                  'Cotización aceptada. La solicitud quedó confirmada.',
                )
                setConfirmar(false)
              }}
            >
              Sí, la aceptó
            </BotonPanel>
          </PieAcciones>
        </Dialogo>
      )}
    </Seccion>
  )
}

function FormularioCotizacion({
  s,
  principal,
  siguienteVersion,
  alTerminar,
}: {
  s: Solicitud
  principal: boolean
  siguienteVersion: number
  alTerminar: () => void
}) {
  const { ejecutar, error, setError, ocupado } = useEjecutar(s.id)
  const [monto, setMonto] = useState('')
  const [detalle, setDetalle] = useState('')
  const [montoInvalido, setMontoInvalido] = useState(false)
  const idMonto = useId()
  const idDetalle = useId()
  const idAyuda = useId()

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    const centavos = leerMonto(monto)
    if (centavos === null) {
      setMontoInvalido(true)
      setError('Escribe un monto válido en quetzales, por ejemplo 350 o 350.50.')
      return
    }
    setMontoInvalido(false)
    const ok = await ejecutar(
      { tipo: 'cotizar', montoCentavos: centavos, detalle },
      `Cotización v${siguienteVersion} lista. Avísale al cliente por WhatsApp.`,
    )
    if (ok) {
      setMonto('')
      setDetalle('')
      alTerminar()
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
        <div>
          <label htmlFor={idMonto} className={claseEtiqueta}>
            Monto (Q)
          </label>
          <input
            id={idMonto}
            inputMode="decimal"
            autoComplete="off"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            placeholder="350.00"
            aria-invalid={montoInvalido || undefined}
            aria-describedby={idAyuda}
            className={`${claseCampo} tabular-nums`}
            required
          />
        </div>
        <div>
          <label htmlFor={idDetalle} className={claseEtiqueta}>
            Qué incluye
          </label>
          <input
            id={idDetalle}
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            placeholder="Ej.: Básica, casa de 2 habitaciones"
            maxLength={500}
            className={claseCampo}
            required
          />
        </div>
      </div>
      <p id={idAyuda} className="text-[12px] text-mut">
        {siguienteVersion > 1
          ? `Se guarda como versión ${siguienteVersion}. La anterior queda en el historial como reemplazada.`
          : 'El cliente la ve en su enlace de seguimiento y puede aceptarla.'}
      </p>
      <ErrorEnLinea>{error}</ErrorEnLinea>
      <div className="flex justify-end">
        <BotonPanel
          type="submit"
          variante={principal ? 'principal' : 'secundario'}
          disabled={ocupado}
        >
          {siguienteVersion > 1 ? `Enviar versión ${siguienteVersion}` : 'Enviar cotización'}
        </BotonPanel>
      </div>
    </form>
  )
}
