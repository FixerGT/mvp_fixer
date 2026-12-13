'use client'

import { formatoFechaHora, formatoQ } from '@fixer/domain'
import Link from 'next/link'
import { Seccion } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { PaginaPanel } from './pagina-panel'

/** `/panel/facturas`: pendientes de emitir y emitidas. Se emiten desde el detalle de cada servicio. */
export function FacturasPanel() {
  const { actor } = usePanel()
  const facturas = useConsulta('facturas', async (r) => {
    const f = await r.listarFacturas(actor)
    return f.ok ? f.valor : []
  })
  const pendientes = (facturas ?? []).filter((f) => f.estado === 'pendiente')
  const otras = (facturas ?? []).filter((f) => f.estado !== 'pendiente')
  return (
    <PaginaPanel titulo="Facturas" texto="Emítelas en el portal de tu certificador y registra serie, número y autorización.">
      <Seccion titulo={`Por emitir (${pendientes.length})`}>
        {pendientes.length === 0 && <p className="text-mut">No hay facturas por emitir.</p>}
        {pendientes.map((f) => (
          <p key={f.id} className="border-t border-line py-2 text-[15px]">
            NIT {f.nit} · {f.nombre} · {formatoQ(f.montoCentavos)} ·{' '}
            <Link className="font-semibold text-anil underline" href={`/panel/solicitudes/${f.solicitudId}`}>
              Registrar emisión
            </Link>
          </p>
        ))}
      </Seccion>
      <Seccion titulo="Emitidas y anuladas">
        {otras.map((f) => (
          <p key={f.id} className="border-t border-line py-2 text-[15px]">
            {f.estado === 'emitida' ? `Serie ${f.serie} · N.º ${f.numero}` : 'Anulada'} · NIT {f.nit} · {formatoQ(f.montoCentavos)}
            {f.emitidaEn ? ` · ${formatoFechaHora(f.emitidaEn)}` : ''}
          </p>
        ))}
      </Seccion>
    </PaginaPanel>
  )
}
