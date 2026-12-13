'use client'

import {
  FIXO_CONFIG,
  etiquetaTurno,
  formatoFechaServicio,
  formatoQ,
  type GananciaServicio,
  type ResumenGanancias,
  type ServicioCatalogo,
} from '@fixer/domain'
import { useActorPersonal } from '@/features/ofertas/hooks/use-personal'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Vacio } from '@/shared/ui/vacio'
import { GANANCIAS } from '../content/textos'
import { MisLiquidaciones } from './mis-liquidaciones'
import { useGanancias } from '../hooks/use-dia-a-dia'

/**
 * Ganancias de la persona: resumen de la semana y del mes (servicios, monto y propinas) y la
 * lista del mes por servicio. Los cálculos salen del dominio (`gananciasDe`); la comisión y el
 * reparto, de `FIXO_CONFIG` (PENDIENTE de Edgar).
 */
export function MisGanancias() {
  const enCliente = useEnCliente()
  const actor = useActorPersonal()
  const ganancias = useGanancias(actor)
  const catalogo = useConsulta('servicios', (r) => r.listarServicios())

  if (!enCliente || !actor || ganancias === undefined || ganancias === null || !catalogo) {
    return <p className="py-8 text-center text-mut">Cargando…</p>
  }
  if (!ganancias.ok) return <Alerta mensaje={ganancias.error.mensaje} />
  const g = ganancias.valor

  return (
    <div className="space-y-10">
      <div className="grid gap-4 sm:grid-cols-2">
        <Resumen titulo={GANANCIAS.semana} r={g.semana} />
        <Resumen titulo={GANANCIAS.mes} r={g.mes} />
      </div>
      <div className="space-y-1 text-[15px] text-mut">
        <p>{GANANCIAS.comision(g.comision.rapidoPorcentaje, g.comision.ofertasPorcentaje)}</p>
        <p>{GANANCIAS.propinasTuyas(FIXO_CONFIG.politicas.propina.porcentajeParaPersonal)}</p>
        <p>{GANANCIAS.cuenta}</p>
      </div>
      <MisLiquidaciones actor={actor} />
      <section aria-labelledby="ganancias-lista">
        <h2 id="ganancias-lista" className="font-head text-[20px] font-bold text-ink">
          {GANANCIAS.lista}
        </h2>
        {g.servicios.length === 0 ? (
          <Vacio titulo={GANANCIAS.vacio} texto={GANANCIAS.vacioTexto} />
        ) : (
          <ul className="mt-4 grid gap-3 lg:grid-cols-2">
            {g.servicios.map((l) => (
              <li key={l.solicitudId}>
                <LineaGanancia l={l} catalogo={catalogo} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function Resumen({ titulo, r }: { titulo: string; r: ResumenGanancias }) {
  return (
    <section aria-label={titulo} className="rounded-card border border-line bg-white p-4">
      <h2 className="text-[15px] font-semibold text-mut">{titulo}</h2>
      <p className="mt-1 text-[32px] leading-tight font-bold tabular-nums text-ink">{formatoQ(r.totalCentavos)}</p>
      <p className="mt-1 text-[15px] text-ink">{GANANCIAS.servicios(r.servicios)}</p>
      <p className="text-[15px] text-mut">{GANANCIAS.propinas(formatoQ(r.propinasCentavos))}</p>
      {r.porConfirmar > 0 && (
        <p className="mt-2 text-[14px] font-semibold text-sol-d">
          {GANANCIAS.porConfirmar(formatoQ(r.porConfirmarCentavos), r.porConfirmar)}
        </p>
      )}
    </section>
  )
}

const COLOR_ESTADO: Record<GananciaServicio['estado'], string> = {
  ganado: 'bg-ok-l text-ok',
  por_confirmar: 'bg-sol-l text-sol-d',
  con_reclamo: 'bg-coral-l text-coral-d',
}

function LineaGanancia({ l, catalogo }: { l: GananciaServicio; catalogo: ServicioCatalogo[] }) {
  const servicio =
    l.tipo === 'cancelacion'
      ? GANANCIAS.cargo
      : l.items
          .map((i) => catalogo.find((c) => c.id === i.servicioId)?.nombre)
          .filter(Boolean)
          .join(' · ')
  return (
    <article className="h-full rounded-card border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-ink first-letter:uppercase">{formatoFechaServicio(l.fecha)}</p>
          <p className="text-[14px] text-mut">
            {etiquetaTurno(l.turno)} · {l.codigo}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-[13px] font-semibold ${COLOR_ESTADO[l.estado]}`}>
          {GANANCIAS.estado[l.estado]}
        </span>
      </div>
      <p className="mt-2 text-[15px]">{servicio}</p>
      <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[15px] tabular-nums">
        <dt className="text-mut">{GANANCIAS.precio}</dt>
        <dd className="text-right">{formatoQ(l.precioCentavos)}</dd>
        <dt className="text-mut">{GANANCIAS.comisionLinea(l.comisionPorcentaje)}</dt>
        <dd className="text-right">{formatoQ(l.netoCentavos - l.precioCentavos)}</dd>
        {l.propinaCentavos > 0 && (
          <>
            <dt className="text-mut">{GANANCIAS.propina}</dt>
            <dd className="text-right">{formatoQ(l.propinaCentavos)}</dd>
          </>
        )}
        <dt className="font-bold text-ink">{GANANCIAS.recibes}</dt>
        <dd className="text-right font-bold text-ink">{formatoQ(l.totalCentavos)}</dd>
      </dl>
    </article>
  )
}
