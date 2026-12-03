'use client'

import {
  FIXO_CONFIG,
  formatoFechaHora,
  formatoQ,
  modoDe,
  puede,
  type OfertaVisible,
  type Solicitud,
} from '@fixer/domain'
import { useState } from 'react'
import { useAccionCliente } from '@/features/seguimiento/hooks/use-seguimiento'
import { actorCliente } from '@/features/seguimiento/model/seguimiento'
import { useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { PerfilPersona } from '@/shared/ui/perfil-persona'
import { ESTADO_OFERTA, OFERTAS_CLIENTE } from '../content/textos'

/**
 * «Con ofertas», del lado del cliente: compara las ofertas (precio, calificación, comentario) y
 * elige una. Si nadie ofertó, puede pasar a «Fixer elige». Solo se ve mientras la solicitud
 * espera ofertas.
 */
export function OfertasCliente({
  solicitud: s,
  clienteId,
  principal,
}: {
  solicitud: Solicitud
  clienteId?: string
  principal: boolean
}) {
  const visible = modoDe(s) === 'ofertas' && s.estado === 'solicitada' && !!s.publicacion
  const actor = actorCliente(s, clienteId)
  const ofertas = useConsulta(visible ? `ofertas:${s.id}:${s.actualizadaEn}` : 'ofertas:off', async (r) => {
    if (!visible) return []
    const res = await r.listarOfertas(s.id, actor)
    return res.ok ? res.valor : []
  })
  if (!visible || !s.publicacion) return null
  return <Contenido s={s} ofertas={ofertas} principal={principal} />
}

function Contenido({
  s,
  ofertas,
  principal,
}: {
  s: Solicitud
  ofertas: OfertaVisible[] | undefined
  principal: boolean
}) {
  const { ejecutar, enviando, error } = useAccionCliente(s)
  const [elegida, setElegida] = useState<string | null>(null)
  const pub = s.publicacion!
  const abierta = pub.resultado == null
  const vigentes = (ofertas ?? []).filter((o) => o.estado === 'vigente')
  const seleccion = vigentes.find((o) => o.id === elegida) ?? null
  const puedePasar = puede(s, 'pasar_a_rapido', 'cliente', FIXO_CONFIG).ok

  return (
    <section
      id="ofertas"
      aria-labelledby="ofertas-titulo"
      className={`rounded-card bg-white p-5 sm:p-6 ${principal ? 'border-2 border-anil shadow-[0_12px_32px_-18px_rgb(59_51_230/0.55)]' : 'border border-line'}`}
    >
      <h2 id="ofertas-titulo" className="font-ui text-lg font-bold tracking-tight">
        {OFERTAS_CLIENTE.titulo}
      </h2>
      {abierta ? (
        <p className="mt-1 text-[15px] text-mut">{OFERTAS_CLIENTE.hasta(formatoFechaHora(pub.abiertaHasta))}</p>
      ) : (
        pub.resultado === 'sin_ofertas' && (
          <p className="mt-3 rounded-control bg-sol-l px-3 py-2 text-[15px] font-semibold text-sol-d">
            {OFERTAS_CLIENTE.nadie}
          </p>
        )
      )}

      {ofertas === undefined ? (
        <div className="mt-4 h-24 animate-pulse rounded-card bg-soft" aria-busy="true" />
      ) : ofertas.length === 0 ? (
        abierta && <p className="mt-4 text-[15px]">{OFERTAS_CLIENTE.esperando}</p>
      ) : (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (seleccion) void ejecutar({ tipo: 'elegir_oferta', ofertaId: seleccion.id })
          }}
        >
          <fieldset disabled={!abierta || enviando}>
            <legend className="sr-only">{OFERTAS_CLIENTE.eligeUna}</legend>
            <ul className="grid gap-3">
              {ofertas.map((o) => {
                const elegible = o.estado === 'vigente'
                return (
                  <li key={o.id}>
                    <label
                      className={
                        'flex gap-3 rounded-card border-2 p-4 transition-colors ' +
                        (elegible
                          ? 'cursor-pointer border-line hover:border-anil/50 has-[:checked]:border-anil has-[:checked]:bg-anil-l/40 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-coral'
                          : 'border-line bg-soft/60')
                      }
                    >
                      <input
                        type="radio"
                        name="oferta"
                        value={o.id}
                        checked={elegida === o.id}
                        disabled={!elegible}
                        onChange={() => setElegida(o.id)}
                        aria-label={`${o.perfil.nombrePila}, ${formatoQ(o.montoCentavos)}`}
                        className="sr-only"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <PerfilPersona perfil={o.perfil} tamano="compacto" />
                          <p className="text-[22px] leading-none font-bold tabular-nums text-ink">
                            {formatoQ(o.montoCentavos)}
                          </p>
                        </div>
                        {o.comentario && <p className="mt-2 text-[15px]">«{o.comentario}»</p>}
                        <p className="mt-1 text-[13px] text-mut">
                          {o.estado === 'vigente'
                            ? OFERTAS_CLIENTE.vence(formatoFechaHora(o.venceEn))
                            : ESTADO_OFERTA[o.estado]}
                        </p>
                      </div>
                    </label>
                  </li>
                )
              })}
            </ul>
          </fieldset>
          {abierta && vigentes.length > 0 && (
            <div className="mt-5">
              <Boton
                type="submit"
                variante={principal ? 'principal' : 'secundario'}
                className="w-full whitespace-normal!"
                disabled={!seleccion || enviando}
                aria-busy={enviando}
              >
                {seleccion
                  ? OFERTAS_CLIENTE.elegir(seleccion.perfil.nombrePila, formatoQ(seleccion.montoCentavos))
                  : OFERTAS_CLIENTE.eligeUna}
              </Boton>
              <p className="mt-2 text-center text-sm text-mut">{OFERTAS_CLIENTE.despues}</p>
            </div>
          )}
        </form>
      )}

      {puedePasar && (
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-[14px] text-mut">{OFERTAS_CLIENTE.pasarAyuda}</p>
          <Boton
            variante="fantasma"
            className="mt-1 -ml-3 min-h-11 px-3"
            disabled={enviando}
            onClick={() => void ejecutar({ tipo: 'pasar_a_rapido' })}
          >
            {OFERTAS_CLIENTE.pasar}
          </Boton>
        </div>
      )}
      <Alerta mensaje={error} className="mt-3" />
    </section>
  )
}
