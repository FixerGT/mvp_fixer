'use client'

import {
  ETIQUETA_VERIFICACION_HOGAR,
  FIXO_CONFIG,
  formatoFechaHora,
  type MetodoVerificacionHogar,
  type Solicitud,
  type VerificacionHogar,
} from '@fixer/domain'
import { useId, useState } from 'react'
import {
  BotonPanel,
  ErrorEnLinea,
  Pendiente,
  Seccion,
  claseCampo,
  claseEtiqueta,
} from '@/features/panel-shell/components/ui'
import { useAvisos } from '@/features/panel-shell/hooks/use-avisos'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { mensajeError } from '@/features/panel-shell/model/errores'
import { repositorio } from '@/shared/lib/repositorio'
import { useVerificacionHogar } from '../hooks/use-verificacion-hogar'

const METODOS: Array<{ valor: MetodoVerificacionHogar; ayuda: string }> = [
  { valor: 'llamada', ayuda: 'Confirmaste la dirección y las referencias.' },
  { valor: 'foto_whatsapp', ayuda: 'Mandó una foto de la fachada.' },
  { valor: 'servicio_anterior', ayuda: 'Ya fuimos a esa casa antes.' },
]

/** Cómo, quién y cuándo se verificó una casa. */
export function DetalleVerificacionCasa({ v }: { v: VerificacionHogar }) {
  return (
    <div className="text-[12.5px] text-mut">
      <p>
        <span className="font-semibold text-ink">{ETIQUETA_VERIFICACION_HOGAR[v.metodo]}</span> ·{' '}
        {v.por.nombre} · <time dateTime={v.en}>{formatoFechaHora(v.en)}</time>
      </p>
      {v.nota && <p className="text-ink">“{v.nota}”</p>}
    </div>
  )
}

/**
 * Que la casa existe y es del cliente. Se verifica una sola vez y se pierde si el cliente
 * cambia el lugar. Sin verificar no se asigna personal (configurable).
 */
export function VerificacionCasa({ s, principal }: { s: Solicitud; principal: boolean }) {
  const { actor } = usePanel()
  const v = useVerificacionHogar(s.hogarId)
  const esEquipo = actor.tipo === 'agente' || actor.tipo === 'admin'
  const aplica = s.estado !== 'cancelada' && s.estado !== 'cerrada'

  return (
    <Seccion id="casa" titulo="Casa">
      {v === undefined ? (
        <Pendiente>Cargando…</Pendiente>
      ) : v ? (
        <div className="rounded-control bg-ok-l px-3 py-2">
          <p className="font-semibold text-ok">Verificada</p>
          <DetalleVerificacionCasa v={v} />
        </div>
      ) : (
        <>
          <div className="rounded-control bg-sol-l px-3 py-2 text-sol-d">
            <p className="font-semibold">Por verificar</p>
            {FIXO_CONFIG.exigirHogarVerificado && (
              <p>No se puede asignar personal hasta verificarla.</p>
            )}
          </div>
          {esEquipo && aplica && <FormularioVerificar hogarId={s.hogarId} principal={principal} />}
        </>
      )}
    </Seccion>
  )
}

function FormularioVerificar({ hogarId, principal }: { hogarId: string; principal: boolean }) {
  const { actor } = usePanel()
  const avisar = useAvisos()
  const [metodo, setMetodo] = useState<MetodoVerificacionHogar>('llamada')
  const [nota, setNota] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const id = useId()

  return (
    <form
      className="mt-3 space-y-3"
      onSubmit={async (e) => {
        e.preventDefault()
        setOcupado(true)
        const r = await repositorio().verificarHogar(hogarId, { metodo, nota: nota.trim() }, actor)
        setOcupado(false)
        if (r.ok) {
          setError(null)
          setNota('')
          avisar('ok', 'Casa verificada.')
          return
        }
        const msg = mensajeError(r.error)
        setError(msg)
        avisar('error', msg)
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
                name={`${id}-metodo`}
                value={m.valor}
                checked={metodo === m.valor}
                onChange={() => setMetodo(m.valor)}
                className="mt-0.5 h-4 w-4 accent-anil"
              />
              <span>
                <span className="block font-semibold">{ETIQUETA_VERIFICACION_HOGAR[m.valor]}</span>
                <span className="block text-[12px] text-mut">{m.ayuda}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={`${id}-nota`} className={claseEtiqueta}>
          Nota
        </label>
        <textarea
          id={`${id}-nota`}
          rows={2}
          maxLength={300}
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Ej.: Confirmó el portón negro y la casa de dos niveles"
          className={claseCampo}
        />
      </div>
      <ErrorEnLinea>{error}</ErrorEnLinea>
      <div className="flex justify-end">
        <BotonPanel type="submit" variante={principal ? 'principal' : 'secundario'} disabled={ocupado}>
          Verificar casa
        </BotonPanel>
      </div>
    </form>
  )
}
