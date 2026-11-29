'use client'

import { formatoFechaHora } from '@fixer/domain'
import { Pendiente } from '@/features/panel-shell/components/ui'
import { useConsulta } from '@/shared/lib/repositorio'
import { cambiosLegibles, etiquetaAccion, etiquetaActor } from '../model/cambios'
import { DetalleCambios, useNombres } from './cambios'

/** Historial de una solicitud: quién hizo qué y cuándo (hora de Guatemala), lo más reciente arriba. */
export function LineaTiempo({ solicitudId }: { solicitudId: string }) {
  const eventos = useConsulta(`bitacora:${solicitudId}`, (r) =>
    r.bitacora({ entidadId: solicitudId }),
  )
  const nombres = useNombres()

  if (!eventos) return <Pendiente>Cargando historial…</Pendiente>
  if (eventos.length === 0) return <Pendiente>Sin movimientos todavía.</Pendiente>

  return (
    <ol className="relative space-y-3 border-l-2 border-line pl-4">
      {eventos.map((ev, i) => (
        <li key={ev.id} className="relative">
          <span
            aria-hidden
            className={`absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full ring-2 ring-white ${i === 0 ? 'bg-anil' : 'bg-line'}`}
          />
          <p className="font-semibold">{etiquetaAccion(ev)}</p>
          <p className="text-[12.5px] text-mut">
            {etiquetaActor(ev.actor)} · <time dateTime={ev.en}>{formatoFechaHora(ev.en)}</time>
          </p>
          <DetalleCambios cambios={cambiosLegibles(ev, nombres)} creacion={ev.antes === null} />
        </li>
      ))}
    </ol>
  )
}
