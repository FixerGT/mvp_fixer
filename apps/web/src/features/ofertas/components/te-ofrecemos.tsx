'use client'

import {
  FIXO_CONFIG,
  formatoHora,
  formatoQ,
  netoDe,
  type Actor,
  type ServicioCatalogo,
  type TrabajoVisible,
} from '@fixer/domain'
import { useState } from 'react'
import { useAhora } from '@/features/proveedor/hooks/use-dia-a-dia'
import { PLAZO } from '@/features/proveedor/content/textos'
import { plazoRestante } from '@/features/proveedor/model/plazo'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { Dialogo } from '@/shared/ui/dialogo'
import { OFRECIMIENTO } from '../content/textos'
import { useActorPersonal } from '../hooks/use-personal'
import { ResumenTrabajo } from './resumen-trabajo'

/**
 * «Fixer elige», del lado del personal: los servicios que Fixer le ofrece, el que vence primero
 * arriba, con lo que falta para responder. Acepta en un toque o dice que no puede (con motivo
 * opcional). `principal`: si el «Aceptar» del primero es el botón principal de la pantalla.
 */
export function TeOfrecemos({ principal = true, className }: { principal?: boolean; className?: string } = {}) {
  const actor = useActorPersonal()
  const ofrecidos = useConsulta(actor ? `ofrecimientos:${actor.id}` : 'ofrecimientos:off', (r) =>
    actor ? r.listarOfrecimientos(actor) : Promise.resolve([]),
  )
  const catalogo = useConsulta('servicios', (r) => r.listarServicios())
  const [aviso, setAviso] = useState<string | null>(null)
  if (!actor || !ofrecidos || !catalogo) return null
  // Sin nada pendiente ni aviso que mostrar no ocupa lugar (el estado se conserva igual).
  if (ofrecidos.length === 0 && !aviso) return null
  return (
    <div className={className}>
      <p role="status" className="mb-4 rounded-control bg-ok-l px-3 py-2 text-[15px] font-semibold text-ok empty:hidden">
        {aviso}
      </p>
      {ofrecidos.length > 0 && (
        <section aria-labelledby="te-ofrecemos">
          <h2 id="te-ofrecemos" className="font-head text-[22px] font-bold text-ink">
            {OFRECIMIENTO.titulo}
          </h2>
          <p className="mt-1 text-[15px] text-mut">{OFRECIMIENTO.texto}</p>
          <ul className="mt-4 space-y-3">
            {porVencer(ofrecidos).map((t, i) => (
              <li key={t.solicitudId}>
                <TarjetaOfrecida
                  t={t}
                  catalogo={catalogo}
                  actor={actor}
                  principal={principal && i === 0}
                  onListo={setAviso}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/** El que vence primero, arriba. */
function porVencer(lista: TrabajoVisible[]): TrabajoVisible[] {
  return [...lista].sort((a, b) => (a.ofrecimiento?.venceEn ?? '').localeCompare(b.ofrecimiento?.venceEn ?? ''))
}

function TarjetaOfrecida({
  t,
  catalogo,
  actor,
  principal,
  onListo,
}: {
  t: TrabajoVisible
  catalogo: ServicioCatalogo[]
  actor: Actor
  principal: boolean
  onListo: (aviso: string) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function responder(acepta: boolean) {
    setOcupado(true)
    setError(null)
    const r = await repositorio().responderOfrecimiento(t.solicitudId, { acepta, motivo }, actor)
    setOcupado(false)
    if (!r.ok) return setError(r.error.mensaje)
    setAbierto(false)
    onListo(acepta ? OFRECIMIENTO.aceptado : OFRECIMIENTO.rechazado)
  }

  return (
    <article className="rounded-card border-2 border-anil bg-white p-4">
      <ResumenTrabajo t={t} catalogo={catalogo} />
      {t.ofrecimiento?.montoCentavos != null && (
        <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
          <span className="text-[22px] font-bold tabular-nums text-ink">{formatoQ(t.ofrecimiento.montoCentavos)}</span>
          <span className="text-[15px] text-mut">
            {PLAZO.recibes(formatoQ(netoDe(t.ofrecimiento.montoCentavos, t, FIXO_CONFIG)))}
          </span>
        </p>
      )}
      {t.ofrecimiento && <Plazo venceEn={t.ofrecimiento.venceEn} />}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Boton variante="secundario" disabled={ocupado} onClick={() => setAbierto(true)}>
          {OFRECIMIENTO.noPuedo}
        </Boton>
        <Boton
          variante={principal ? 'principal' : 'secundario'}
          disabled={ocupado}
          aria-busy={ocupado}
          onClick={() => void responder(true)}
        >
          {OFRECIMIENTO.aceptar}
        </Boton>
      </div>
      <Alerta mensaje={abierto ? null : error} className="mt-3" />
      <Dialogo abierto={abierto} alCerrar={() => setAbierto(false)} titulo={OFRECIMIENTO.motivo}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void responder(false)
          }}
        >
          <label htmlFor={`motivo-${t.solicitudId}`} className="block text-[15px] font-semibold">
            Motivo <span className="font-normal text-mut">(opcional)</span>
          </label>
          <p className="text-sm text-mut">{OFRECIMIENTO.motivoAyuda}</p>
          <textarea
            id={`motivo-${t.solicitudId}`}
            rows={3}
            maxLength={300}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            className="mt-1.5 block w-full rounded-control border border-line bg-white px-4 py-3 text-base focus:border-anil"
          />
          <Alerta mensaje={error} className="mt-3" />
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <Boton type="submit" variante="peligro" disabled={ocupado}>
              {OFRECIMIENTO.confirmarNo}
            </Boton>
            <Boton variante="fantasma" onClick={() => setAbierto(false)} className="sm:order-first">
              {OFRECIMIENTO.volver}
            </Boton>
          </div>
        </form>
      </Dialogo>
    </article>
  )
}

/** Cuenta regresiva del plazo para responder; se pone en rojo cuando quedan 15 minutos o menos. */
function Plazo({ venceEn }: { venceEn: string }) {
  const p = plazoRestante(venceEn, useAhora())
  return (
    <p className={`mt-2 text-[15px] font-semibold ${p.urgente ? 'text-coral-d' : 'text-sol-d'}`}>
      <time dateTime={venceEn}>{p.vencido ? PLAZO.vencio : PLAZO.quedan(p.resto)}</time>
      <span className="font-normal text-mut"> · {PLAZO.antesDe(formatoHora(venceEn))}</span>
    </p>
  )
}
