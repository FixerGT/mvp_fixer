'use client'

import { formatoQ, type Actor } from '@fixer/domain'
import { useConsulta } from '@/shared/lib/repositorio'

const ESTADO = { aprobada: 'Aprobada, en camino', pagada: 'Pagada', borrador: 'En revisión' } as const

/** Pagos semanales de la persona: lo aprobado y lo pagado (los borradores no se ven). */
export function MisLiquidaciones({ actor }: { actor: Actor }) {
  const lista = useConsulta(`mis-liquidaciones:${actor.id}`, async (r) => {
    const l = await r.misLiquidaciones(actor.id, actor)
    return l.ok ? l.valor : []
  })
  if (!lista) return null
  return (
    <section aria-labelledby="liq-titulo">
      <h2 id="liq-titulo" className="font-head text-[20px] font-bold text-ink">
        Mis pagos
      </h2>
      {lista.length === 0 ? (
        <p className="mt-2 text-[15px] text-mut">Tu primer pago semanal aparece aquí el lunes después de tu primera semana.</p>
      ) : (
        <ul className="mt-4 grid gap-3 lg:grid-cols-2">
          {lista.map((l) => (
            <li key={l.id} className="rounded-card border border-line bg-white p-4 text-[15px]">
              <p className="font-semibold">Semana del {l.semanaInicio}</p>
              <p className="font-head text-xl font-bold">{formatoQ(l.totalCentavos)}</p>
              <p className="text-mut">
                {ESTADO[l.estado]}
                {l.estado === 'pagada' && l.referencia ? ` · ref. ${l.referencia}` : ''}
              </p>
              {l.propinasCentavos > 0 && <p className="text-mut">Incluye {formatoQ(l.propinasCentavos)} de propinas.</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
