'use client'

import {
  FIXO_CONFIG,
  formatoFechaHora,
  formatoQ,
  netoParaPersonal,
  type Actor,
  type ServicioCatalogo,
  type TrabajoVisible,
} from '@fixer/domain'
import { useState } from 'react'
import { centavosDeTexto } from '@/features/solicitud/model/borrador'
import { repositorio, useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { Dialogo } from '@/shared/ui/dialogo'
import { Vacio } from '@/shared/ui/vacio'
import { ESTADO_OFERTA, TRABAJOS } from '../content/textos'
import { useActorPersonal } from '../hooks/use-personal'
import { ResumenTrabajo } from './resumen-trabajo'

const claseEntrada =
  'block w-full min-h-12 rounded-control border border-line bg-white px-4 py-3 text-base text-ink focus:border-anil aria-[invalid=true]:border-coral-d'

/**
 * «Trabajos cerca»: limpiezas publicadas «Con ofertas» en las zonas de la persona. Sin dirección
 * ni datos del cliente: eso lo ve cuando la asignan.
 */
export function TrabajosCerca() {
  const enCliente = useEnCliente()
  const actor = useActorPersonal()
  const trabajos = useConsulta(actor ? `trabajos-cerca:${actor.id}` : 'trabajos-cerca:off', (r) =>
    actor ? r.listarTrabajosCerca(actor) : Promise.resolve([]),
  )
  const catalogo = useConsulta('servicios', (r) => r.listarServicios())
  const [aviso, setAviso] = useState<string | null>(null)

  if (!enCliente || !actor || !trabajos || !catalogo) {
    return <p className="py-8 text-center text-mut">Cargando…</p>
  }
  return (
    <div>
      <p className="text-[15px] text-mut">{TRABAJOS.sinDireccion}</p>
      <p role="status" className="mt-4 rounded-control bg-ok-l px-3 py-2 text-[15px] font-semibold text-ok empty:hidden">
        {aviso}
      </p>
      {trabajos.length === 0 ? (
        <div className="mt-6">
          <Vacio titulo={TRABAJOS.vacio} texto={TRABAJOS.vacioTexto} />
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {trabajos.map((t) => (
            <li key={t.solicitudId}>
              <TarjetaTrabajo t={t} catalogo={catalogo} actor={actor} onAviso={setAviso} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function TarjetaTrabajo({
  t,
  catalogo,
  actor,
  onAviso,
}: {
  t: TrabajoVisible
  catalogo: ServicioCatalogo[]
  actor: Actor
  onAviso: (texto: string) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const viva = t.misOfertas.find((o) => o.estadoVisible === 'vigente')
  const elegida = t.misOfertas.some((o) => o.estadoVisible === 'elegida')
  const anteriores = t.misOfertas.filter((o) => o !== viva)
  const abierta = t.abiertaHasta != null && !elegida

  async function retirar(ofertaId: string) {
    setOcupado(true)
    setError(null)
    const r = await repositorio().retirarOferta(t.solicitudId, ofertaId, actor)
    setOcupado(false)
    if (!r.ok) return setError(r.error.mensaje)
    onAviso(TRABAJOS.retirada)
  }

  return (
    <article className={`rounded-card bg-white p-4 ${elegida ? 'border-2 border-ok' : 'border border-line'}`}>
      <ResumenTrabajo t={t} catalogo={catalogo} />
      {t.precioSugeridoCentavos != null && (
        <p className="mt-2 text-[15px] font-semibold">{TRABAJOS.sugerido(formatoQ(t.precioSugeridoCentavos))}</p>
      )}
      {abierta && t.abiertaHasta && (
        <p className="mt-1 text-[14px] text-mut">{TRABAJOS.hasta(formatoFechaHora(t.abiertaHasta))}</p>
      )}
      {elegida && <p className="mt-2 text-[15px] font-semibold text-ok">{TRABAJOS.teEligieron}</p>}
      {viva && (
        <p className="mt-2 rounded-control bg-anil-l px-3 py-2 text-[15px] font-semibold text-anil-d">
          {TRABAJOS.tuOferta(formatoQ(viva.montoCentavos))}
        </p>
      )}
      {anteriores.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-[14px] text-mut">
          {anteriores.map((o) => (
            <li key={o.id}>
              {formatoQ(o.montoCentavos)} · {ESTADO_OFERTA[o.estadoVisible]}
            </li>
          ))}
        </ul>
      )}
      {abierta && (
        <div className="mt-4">
          {viva ? (
            <Boton variante="secundario" className="w-full" disabled={ocupado} onClick={() => void retirar(viva.id)}>
              {TRABAJOS.retirar}
            </Boton>
          ) : (
            <Boton
              variante="secundario"
              className="w-full"
              onClick={() => {
                setError(null)
                setAbierto(true)
              }}
            >
              {anteriores.length > 0 ? TRABAJOS.otraOferta : TRABAJOS.ofertar}
            </Boton>
          )}
        </div>
      )}
      <Alerta mensaje={abierto ? null : error} className="mt-3" />
      <DialogoOferta
        t={t}
        actor={actor}
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        onEnviada={() => {
          setAbierto(false)
          onAviso(TRABAJOS.enviada)
        }}
      />
    </article>
  )
}

function DialogoOferta({
  t,
  actor,
  abierto,
  alCerrar,
  onEnviada,
}: {
  t: TrabajoVisible
  actor: Actor
  abierto: boolean
  alCerrar: () => void
  onEnviada: () => void
}) {
  const [monto, setMonto] = useState(t.precioSugeridoCentavos != null ? String(t.precioSugeridoCentavos / 100) : '')
  const [comentario, setComentario] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const centavos = centavosDeTexto(monto)
  const valido = centavos != null && !Number.isNaN(centavos)
  const idMonto = `monto-${t.solicitudId}`
  const idComentario = `comentario-${t.solicitudId}`

  async function enviar() {
    if (!valido) {
      setError('Escribe tu precio, por ejemplo 300')
      document.getElementById(idMonto)?.focus()
      return
    }
    setOcupado(true)
    setError(null)
    const r = await repositorio().ofertar(t.solicitudId, { montoCentavos: centavos, comentario }, actor)
    setOcupado(false)
    if (!r.ok) return setError(r.error.mensaje)
    onEnviada()
  }

  return (
    <Dialogo abierto={abierto} alCerrar={alCerrar} titulo={TRABAJOS.ofertar} ancladoAbajo>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void enviar()
        }}
        className="grid gap-4"
      >
        <div>
          <label htmlFor={idMonto} className="block text-[15px] font-semibold">
            {TRABAJOS.monto}
          </label>
          <div className="relative mt-1.5">
            <span aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-semibold text-mut">
              Q
            </span>
            <input
              id={idMonto}
              inputMode="decimal"
              autoComplete="off"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              aria-invalid={Boolean(error) && !valido}
              aria-describedby={`${idMonto}-neto`}
              className={`${claseEntrada} pl-9`}
            />
          </div>
          <p id={`${idMonto}-neto`} className="mt-1.5 text-sm text-mut" aria-live="polite">
            {valido ? TRABAJOS.neto(formatoQ(netoParaPersonal(centavos, FIXO_CONFIG))) : ''}
          </p>
        </div>
        <div>
          <label htmlFor={idComentario} className="block text-[15px] font-semibold">
            {TRABAJOS.comentario} <span className="font-normal text-mut">(opcional)</span>
          </label>
          <p id={`${idComentario}-ayuda`} className="text-sm text-mut">
            {TRABAJOS.comentarioAyuda}
          </p>
          <textarea
            id={idComentario}
            rows={2}
            maxLength={200}
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            aria-describedby={`${idComentario}-ayuda`}
            className={`${claseEntrada} mt-1.5`}
          />
        </div>
        <Alerta mensaje={error} />
        <div className="grid gap-2 sm:grid-cols-2">
          <Boton type="submit" disabled={ocupado} aria-busy={ocupado}>
            {TRABAJOS.enviar}
          </Boton>
          <Boton variante="fantasma" onClick={alCerrar} className="sm:order-first">
            Volver
          </Boton>
        </div>
      </form>
    </Dialogo>
  )
}
