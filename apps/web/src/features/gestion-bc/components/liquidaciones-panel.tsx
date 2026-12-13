'use client'

import { formatoQ, type Liquidacion } from '@fixer/domain'
import Link from 'next/link'
import { useState } from 'react'
import { BotonPanel, ErrorEnLinea, Seccion, claseCampo, claseEtiqueta } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { PaginaPanel, SoloAdmin } from './pagina-panel'

const ESTADO = { borrador: 'Borrador', aprobada: 'Aprobada', pagada: 'Pagada' } as const

/** `/panel/liquidaciones`: pagos semanales al personal. */
export function LiquidacionesPanel() {
  const { actor, esAdmin, usuarios } = usePanel()
  void usuarios
  const liquidaciones = useConsulta('liquidaciones', async (r) => {
    const l = await r.listarLiquidaciones(actor)
    return l.ok ? l.valor : []
  })
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  const [error, setError] = useState<string | null>(null)
  const nombre = (id: string) => proveedores?.find((p) => p.id === id)?.nombre ?? id
  return (
    <PaginaPanel titulo="Liquidaciones" texto="Cada lunes se arma el borrador de la semana anterior.">
      <SoloAdmin esAdmin={esAdmin}>
        <div className="flex flex-wrap items-center gap-2">
          <BotonPanel variante="secundario" onClick={async () => { setError(null); const r = await repositorio().generarLiquidaciones(actor); if (!r.ok) setError(r.error.mensaje) }}>
            Armar borradores de la semana
          </BotonPanel>
          <Link href="/panel/ajustes#pago-personal" className="text-[15px] font-semibold text-anil underline">
            Pago al personal
          </Link>
        </div>
        <ErrorEnLinea>{error}</ErrorEnLinea>
        {(liquidaciones ?? []).length === 0 && <p className="text-mut">Todavía no hay liquidaciones.</p>}
        {(liquidaciones ?? []).map((l) => (
          <Fila key={l.id} l={l} nombre={nombre(l.personaId)} />
        ))}
      </SoloAdmin>
    </PaginaPanel>
  )
}

function Fila({ l, nombre }: { l: Liquidacion; nombre: string }) {
  const { actor } = usePanel()
  const [ref, setRef] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <Seccion titulo={`${nombre} · semana del ${l.semanaInicio} · ${ESTADO[l.estado]}`}>
      <ul className="text-[15px]">
        {l.lineas.map((x) => (
          <li key={`${x.solicitudId}-${x.concepto}`} className="flex justify-between gap-3">
            <span>{x.concepto}</span>
            <span>{formatoQ(x.montoCentavos)}</span>
          </li>
        ))}
        {l.propinasCentavos > 0 && (
          <li className="flex justify-between gap-3">
            <span>Propinas</span>
            <span>{formatoQ(l.propinasCentavos)}</span>
          </li>
        )}
      </ul>
      <p className="mt-2 font-semibold">Total {formatoQ(l.totalCentavos)}</p>
      {l.faltantes.length > 0 && (
        <p className="mt-1 text-coral-d">No se puede aprobar: falta el monto de {l.faltantes.join(', ')} en Pago al personal.</p>
      )}
      <ErrorEnLinea>{error}</ErrorEnLinea>
      {l.estado === 'borrador' && (
        <div className="mt-2">
          <BotonPanel disabled={l.faltantes.length > 0} onClick={async () => { const r = await repositorio().aprobarLiquidacion(l.id, actor); if (!r.ok) setError(r.error.mensaje) }}>
            Aprobar
          </BotonPanel>
        </div>
      )}
      {l.estado === 'aprobada' && (
        <div className="mt-2 grid gap-2">
          <label htmlFor={`ref-${l.id}`} className={claseEtiqueta}>
            Referencia del pago
          </label>
          <input id={`ref-${l.id}`} value={ref} onChange={(e) => setRef(e.target.value)} className={claseCampo} />
          <div>
            <BotonPanel disabled={!ref.trim()} onClick={async () => { const r = await repositorio().pagarLiquidacion(l.id, ref.trim(), actor); if (!r.ok) setError(r.error.mensaje) }}>
              Marcar como pagada
            </BotonPanel>
          </div>
        </div>
      )}
      {l.estado === 'pagada' && <p className="mt-1 text-mut">Pagada · ref. {l.referencia}</p>}
    </Seccion>
  )
}
