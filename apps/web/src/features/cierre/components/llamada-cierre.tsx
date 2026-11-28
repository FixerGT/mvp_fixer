'use client'

import {
  FIXO_CONFIG,
  formatoFechaHora,
  puede,
  type ResultadoLlamada,
  type Solicitud,
} from '@fixer/domain'
import { useId, useState } from 'react'
import { ETIQUETA_RESULTADO_LLAMADA } from '@/features/bitacora/model/cambios'
import { IconoEstrella } from '@/features/panel-shell/components/iconos'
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

const RESULTADOS: Array<{ valor: ResultadoLlamada; ayuda: string }> = [
  { valor: 'conforme', ayuda: 'Todo bien.' },
  { valor: 'con_observaciones', ayuda: 'Quedó bien, pero comentó algo.' },
  { valor: 'no_contesta', ayuda: 'No permite cerrar: hay que volver a llamar.' },
]

/** Llamada de cierre: obligatoria para cerrar. "No contesta" no cuenta. */
export function LlamadaCierre({ s, principal }: { s: Solicitud; principal: boolean }) {
  const { actor } = usePanel()
  const permiso = puede(s, 'registrar_llamada', actor.tipo, FIXO_CONFIG)
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const [resultado, setResultado] = useState<ResultadoLlamada>('conforme')
  const [nota, setNota] = useState('')
  const [rellamar, setRellamar] = useState(false)
  const idNota = useId()
  const l = s.llamadaCierre
  const formulario = permiso.ok && (!l || l.resultado === 'no_contesta' || rellamar)

  return (
    <Seccion
      id="cierre"
      titulo="Llamada de cierre"
      acciones={
        permiso.ok && l && l.resultado !== 'no_contesta' ? (
          <BotonPanel
            variante="fantasma"
            onClick={() => setRellamar((v) => !v)}
            aria-expanded={rellamar}
          >
            {rellamar ? 'No cambiar' : 'Registrar otra'}
          </BotonPanel>
        ) : undefined
      }
    >
      {l && (
        <div
          className={`rounded-control px-3 py-2 ${l.resultado === 'no_contesta' ? 'bg-coral-l text-coral-d' : 'bg-ok-l'}`}
        >
          <p className="font-semibold">{ETIQUETA_RESULTADO_LLAMADA[l.resultado]}</p>
          {l.nota && <p className="text-ink">“{l.nota}”</p>}
          <p className="text-[12.5px] text-mut">
            {l.registradaPor.nombre} ·{' '}
            <time dateTime={l.registradaEn}>{formatoFechaHora(l.registradaEn)}</time>
          </p>
          {l.resultado === 'no_contesta' && (
            <p className="mt-1 font-medium">
              No contesta no permite cerrar. Vuelve a llamar y registra el resultado.
            </p>
          )}
        </div>
      )}

      {!l && !permiso.ok && (
        <Pendiente>
          {s.estado === 'cancelada'
            ? 'No aplica.'
            : 'Se llama al cliente cuando el servicio esté finalizado.'}
        </Pendiente>
      )}

      {formulario && (
        <form
          className={`space-y-3 ${l ? 'mt-3' : ''}`}
          onSubmit={async (e) => {
            e.preventDefault()
            const ok = await ejecutar(
              { tipo: 'registrar_llamada', resultado, nota },
              resultado === 'no_contesta'
                ? 'Llamada registrada. Sin respuesta todavía no se puede cerrar.'
                : 'Llamada registrada. Ya puedes cerrar la solicitud.',
            )
            if (ok) {
              setNota('')
              setResultado('conforme')
              setRellamar(false)
            }
          }}
        >
          <fieldset>
            <legend className={claseEtiqueta}>Resultado de la llamada</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {RESULTADOS.map((r) => (
                <label
                  key={r.valor}
                  className={`flex cursor-pointer gap-2 rounded-control border px-3 py-2 has-focus-visible:outline-3 has-focus-visible:outline-coral ${
                    resultado === r.valor ? 'border-anil bg-cielo' : 'border-line hover:bg-soft'
                  }`}
                >
                  <input
                    type="radio"
                    name={`resultado-${s.id}`}
                    value={r.valor}
                    checked={resultado === r.valor}
                    onChange={() => setResultado(r.valor)}
                    className="mt-0.5 h-4 w-4 accent-anil"
                  />
                  <span>
                    <span className="block font-semibold">
                      {ETIQUETA_RESULTADO_LLAMADA[r.valor]}
                    </span>
                    <span className="block text-[12px] text-mut">{r.ayuda}</span>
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
              maxLength={500}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Qué dijo el cliente"
              className={claseCampo}
            />
          </div>
          <ErrorEnLinea>{error}</ErrorEnLinea>
          <div className="flex justify-end">
            <BotonPanel
              type="submit"
              variante={principal ? 'principal' : 'secundario'}
              disabled={ocupado}
            >
              Registrar llamada
            </BotonPanel>
          </div>
        </form>
      )}
    </Seccion>
  )
}

/** Lo que el cliente opinó del servicio, si ya evaluó. */
export function EvaluacionCliente({ s }: { s: Solicitud }) {
  const e = s.evaluacion
  if (!e) return null
  return (
    <Seccion id="evaluacion" titulo="Evaluación del cliente">
      <p
        className="flex items-center gap-0.5"
        aria-label={`${e.estrellas} de 5 estrellas`}
        role="img"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <IconoEstrella key={n} llena={n <= e.estrellas} width={20} height={20} />
        ))}
        <span className="ml-2 font-semibold" aria-hidden>
          {e.estrellas} de 5
        </span>
      </p>
      {e.comentario && <p className="mt-1">“{e.comentario}”</p>}
      <p className="mt-0.5 text-[12.5px] text-mut">
        <time dateTime={e.creadaEn}>{formatoFechaHora(e.creadaEn)}</time>
      </p>
    </Seccion>
  )
}
