'use client'

import { formatoFechaHora } from '@fixer/domain'
import { useState } from 'react'
import { BotonPanel, ErrorEnLinea, Seccion } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { PaginaPanel } from './pagina-panel'

/** `/panel/cobertura`: zonas cubiertas y quienes esperan su zona. */
export function CoberturaPanel() {
  const { actor } = usePanel()
  const vigente = useConsulta('tarifario-vigente', (r) => r.tarifarioVigente())
  const lista = useConsulta('lista-espera', async (r) => {
    const l = await r.listarListaEspera(actor)
    return l.ok ? l.valor : []
  })
  const [error, setError] = useState<string | null>(null)

  const cubiertas = vigente?.zonas.zonas ?? []
  const porZona = new Map<string, NonNullable<typeof lista>>()
  for (const e of lista ?? []) {
    const k = e.zona == null ? e.municipioId : `Zona ${e.zona}`
    porZona.set(k, [...(porZona.get(k) ?? []), e])
  }

  async function avisar(ids: string[]) {
    setError(null)
    const r = await repositorio().marcarListaEsperaAvisada(ids, actor)
    if (!r.ok) setError(r.error.mensaje)
  }

  return (
    <PaginaPanel titulo="Cobertura" texto="Zonas donde ya damos servicio y gente que espera su zona.">
      <Seccion titulo="Zonas cubiertas">
        <p className="text-[15px]">{cubiertas.length ? `Zonas ${cubiertas.join(', ')} de Guatemala.` : 'Cargando…'}</p>
        <p className="mt-1 text-mut">Para agregar una zona crea una versión nueva del tarifario.</p>
      </Seccion>
      <Seccion titulo="Lista de espera">
        <ErrorEnLinea>{error}</ErrorEnLinea>
        {porZona.size === 0 ? (
          <p className="text-mut">Nadie espera por ahora.</p>
        ) : (
          [...porZona.entries()].map(([zona, gente]) => {
            const pendientes = gente.filter((g) => !g.avisadaEn)
            return (
              <div key={zona} className="mt-2 rounded-control border border-line p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">
                    {zona} · {gente.length}
                  </p>
                  {pendientes.length > 0 && (
                    <BotonPanel variante="secundario" onClick={() => void avisar(pendientes.map((p) => p.id))}>
                      Marcar como avisadas ({pendientes.length})
                    </BotonPanel>
                  )}
                </div>
                <ul className="mt-1 text-[15px] text-mut">
                  {gente.map((g) => (
                    <li key={g.id}>
                      {g.nombre} · {g.telefono} · {formatoFechaHora(g.creadaEn)}
                      {g.avisadaEn ? ' · avisada' : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })
        )}
      </Seccion>
    </PaginaPanel>
  )
}
