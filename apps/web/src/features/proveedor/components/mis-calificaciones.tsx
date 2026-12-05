'use client'

import { formatoFechaServicio, hoyEnGuatemala, nombreMunicipio } from '@fixer/domain'
import { useActorPersonal } from '@/features/ofertas/hooks/use-personal'
import { useEnCliente } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { CALIFICACIONES } from '../content/textos'
import { useCalificaciones } from '../hooks/use-dia-a-dia'

/**
 * Calificaciones de la persona: el promedio que ven los clientes, las etiquetas que más se
 * repiten y los últimos comentarios. Del cliente, como mucho su nombre de pila y el municipio.
 * Lee `calificacionDe` y `reputacionDe` (vía el repositorio): no calcula un promedio propio.
 */
export function MisCalificaciones() {
  const enCliente = useEnCliente()
  const actor = useActorPersonal()
  const datos = useCalificaciones(actor)

  if (!enCliente || !actor || datos === undefined || datos === null) {
    return <p className="py-8 text-center text-mut">Cargando…</p>
  }
  if (!datos.ok) return <Alerta mensaje={datos.error.mensaje} />
  const { reputacion: r, calificacion: c, comentarios } = datos.valor

  return (
    <div className="grid gap-8 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
      <div className="space-y-6">
        <section aria-labelledby="promedio" className="rounded-card border border-line bg-white p-4">
          <h2 id="promedio" className="text-[15px] font-semibold text-mut">
            {CALIFICACIONES.asiTeVen}
          </h2>
          {r.promedio != null ? (
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-[40px] leading-none font-bold tabular-nums text-ink">{r.promedio.toFixed(1)}</span>
              <span className="text-[16px] text-mut">{CALIFICACIONES.deCinco}</span>
            </p>
          ) : (
            <p className="mt-1 text-[16px] text-ink">{CALIFICACIONES.nueva}</p>
          )}
          <p className="mt-2 text-[15px] text-mut">
            {CALIFICACIONES.calificaciones(r.calificaciones)} · {CALIFICACIONES.servicios(r.serviciosHechos)}
          </p>
        </section>
        {c.etiquetas.length > 0 && (
          <section aria-labelledby="destacan">
            <h2 id="destacan" className="font-head text-[20px] font-bold text-ink">
              {CALIFICACIONES.destacan}
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {c.etiquetas.slice(0, 5).map((e) => (
                <li key={e.etiqueta} className="rounded-full bg-anil-l px-3 py-1 text-[15px] font-semibold text-anil-d">
                  {e.etiqueta} · {e.veces}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <section aria-labelledby="comentarios">
        <h2 id="comentarios" className="font-head text-[20px] font-bold text-ink">
          {CALIFICACIONES.comentarios}
        </h2>
        {comentarios.length === 0 ? (
          <p className="mt-3 text-[16px] text-mut">{CALIFICACIONES.sinComentarios}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {comentarios.map((x) => (
              <li key={x.en} className="rounded-card border border-line bg-white p-4">
                <p className="text-sol-d" role="img" aria-label={CALIFICACIONES.estrellas(x.estrellas)}>
                  {'★'.repeat(x.estrellas)}
                  <span className="text-line">{'★'.repeat(5 - x.estrellas)}</span>
                </p>
                <blockquote className="mt-1 text-[16px] text-ink">{x.comentario}</blockquote>
                <p className="mt-2 text-[14px] text-mut">
                  {CALIFICACIONES.clienteDe(x.cliente, nombreMunicipio(x.municipioId))} ·{' '}
                  {formatoFechaServicio(hoyEnGuatemala(new Date(x.en)))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
