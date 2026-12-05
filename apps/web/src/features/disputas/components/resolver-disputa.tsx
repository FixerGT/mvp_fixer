'use client'

import { FIXO_CONFIG, puede, type Solicitud } from '@fixer/domain'

type ResultadoDisputa = 'favor_cliente' | 'favor_proveedor' | 'parcial'
import { useId, useState } from 'react'
import {
  BotonPanel,
  ErrorEnLinea,
  PieAcciones,
  Seccion,
  claseCampo,
  claseEtiqueta,
} from '@/features/panel-shell/components/ui'
import { useEjecutar } from '@/features/panel-shell/hooks/use-ejecutar'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'

const MOTIVOS: Record<string, string> = {
  no_llego: 'No llegó',
  incompleto: 'Trabajo incompleto',
  dano: 'Daño',
  cobro: 'Cobro',
  otro: 'Otro',
}

const RESULTADOS: { valor: ResultadoDisputa; etiqueta: string }[] = [
  { valor: 'favor_cliente', etiqueta: 'A favor del cliente' },
  { valor: 'favor_proveedor', etiqueta: 'A favor del proveedor' },
  { valor: 'parcial', etiqueta: 'Resolución parcial' },
]

/** Formulario para cerrar un reclamo abierto. */
export function ResolverDisputa({ s, principal }: { s: Solicitud; principal: boolean }) {
  const { actor } = usePanel()
  const permiso = puede(s, 'resolver_disputa', actor.tipo, FIXO_CONFIG)
  const disputa = s.disputa
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const [resultado, setResultado] = useState<ResultadoDisputa>('favor_cliente')
  const [nota, setNota] = useState('')
  const idNota = useId()

  if (!disputa) return null

  const resuelta = !!disputa.resolucion

  return (
    <Seccion id="reclamo" titulo="Reclamo">
      <dl className="space-y-2 text-[13.5px]">
        <div>
          <dt className="text-mut">Motivo</dt>
          <dd className="font-semibold">{MOTIVOS[disputa.motivo] ?? disputa.motivo}</dd>
        </div>
        <div>
          <dt className="text-mut">Detalle del cliente</dt>
          <dd className="whitespace-pre-wrap">{disputa.detalle}</dd>
        </div>
        {resuelta && disputa.resolucion && (
          <div className="rounded-control border border-ok/30 bg-ok-l px-3 py-2">
            <p className="font-semibold text-ok">
              {RESULTADOS.find((r) => r.valor === disputa.resolucion?.resultado)?.etiqueta}
            </p>
            <p className="mt-1 text-ink">{disputa.resolucion.nota}</p>
            <p className="mt-1 text-[12px] text-mut">
              {disputa.resolucion.por.nombre} · {new Date(disputa.resolucion.en).toLocaleString('es-GT')}
            </p>
          </div>
        )}
      </dl>

      {permiso.ok && !resuelta && (
        <form
          className="mt-4 space-y-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (nota.trim().length < 10) return
            await ejecutar(
              { tipo: 'resolver_disputa', resultado, nota: nota.trim() },
              'Reclamo resuelto.',
            )
          }}
        >
          <fieldset>
            <legend className="sr-only">Resultado</legend>
            <ul className="space-y-2">
              {RESULTADOS.map((r) => (
                <li key={r.valor}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-line px-3 has-[:checked]:border-anil has-[:checked]:bg-anil-l">
                    <input
                      type="radio"
                      name="resultado"
                      value={r.valor}
                      checked={resultado === r.valor}
                      onChange={() => setResultado(r.valor)}
                      className="size-4 accent-anil"
                    />
                    <span className="font-semibold">{r.etiqueta}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
          <div>
            <label htmlFor={idNota} className={claseEtiqueta}>
              Nota para el historial
            </label>
            <textarea
              id={idNota}
              required
              minLength={10}
              rows={3}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              className={claseCampo}
              placeholder="Explica la decisión en al menos 10 caracteres"
            />
          </div>
          <PieAcciones>
            <BotonPanel
              type="submit"
              variante={principal ? 'principal' : 'secundario'}
              disabled={ocupado || nota.trim().length < 10}
            >
              Resolver
            </BotonPanel>
          </PieAcciones>
          <ErrorEnLinea>{error}</ErrorEnLinea>
        </form>
      )}
    </Seccion>
  )
}