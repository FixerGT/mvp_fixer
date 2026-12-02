'use client'

import { FIXO_CONFIG, formatoFechaHora, formatoQ, modoDe, puede, type Solicitud } from '@fixer/domain'
import { BotonPanel, ErrorEnLinea, Pendiente, Seccion } from '@/features/panel-shell/components/ui'
import { useEjecutar } from '@/features/panel-shell/hooks/use-ejecutar'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { PerfilPersona } from '@/shared/ui/perfil-persona'
import { ESTADO_OFERTA } from '../content/textos'

/**
 * «Con ofertas» en el panel: las ofertas que llegaron y, si nadie ofertó, el botón para que el
 * equipo intervenga pasándola a «Fixer elige».
 */
export function OfertasPanel({ s, principal }: { s: Solicitud; principal: boolean }) {
  const { actor } = usePanel()
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const pub = s.publicacion
  const visible = !!pub && (modoDe(s) === 'ofertas' || pub.resultado === 'paso_a_rapido')
  const ofertas = useConsulta(visible ? `ofertas-panel:${s.id}:${s.actualizadaEn}` : 'ofertas-panel:off', async (r) => {
    if (!visible) return []
    const res = await r.listarOfertas(s.id, actor)
    return res.ok ? res.valor : []
  })
  if (!visible || !pub) return null
  const puedePasar = puede(s, 'pasar_a_rapido', actor.tipo, FIXO_CONFIG).ok

  return (
    <Seccion id="ofertas" titulo="Ofertas">
      {pub.resultado == null && (
        <p className="mb-2 text-mut">
          Abierta hasta el {formatoFechaHora(pub.abiertaHasta)}
          {pub.precioSugeridoCentavos != null ? ` · el cliente sugiere ${formatoQ(pub.precioSugeridoCentavos)}` : ''}
        </p>
      )}
      {pub.resultado === 'sin_ofertas' && (
        <p className="mb-3 rounded-control bg-coral-l px-3 py-2 font-medium text-coral-d">
          Nadie ofertó a tiempo. Pásala a «Fixer elige» para cotizar y asignar.
        </p>
      )}
      {pub.resultado === 'paso_a_rapido' && <p className="mb-2 text-mut">Pasó a «Fixer elige».</p>}
      {ofertas === undefined ? (
        <Pendiente>Cargando ofertas…</Pendiente>
      ) : ofertas.length === 0 ? (
        <Pendiente>Todavía no hay ofertas.</Pendiente>
      ) : (
        <ul className="divide-y divide-line rounded-control border border-line">
          {ofertas.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <PerfilPersona perfil={o.perfil} tamano="compacto" />
              <span className="text-right">
                <span className="block font-semibold tabular-nums">{formatoQ(o.montoCentavos)}</span>
                <span className="block text-[12px] text-mut">{ESTADO_OFERTA[o.estado]}</span>
              </span>
              {o.comentario && <p className="w-full text-[12.5px] text-mut">«{o.comentario}»</p>}
            </li>
          ))}
        </ul>
      )}
      {puedePasar && (
        <div className="mt-3 flex justify-end">
          <BotonPanel
            variante={principal ? 'principal' : 'secundario'}
            disabled={ocupado}
            onClick={() => void ejecutar({ tipo: 'pasar_a_rapido' }, 'Pasó a «Fixer elige».')}
          >
            Pasar a «Fixer elige»
          </BotonPanel>
        </div>
      )}
      <ErrorEnLinea>{error}</ErrorEnLinea>
    </Seccion>
  )
}
