'use client'

import { formatoFechaHora, type Queja } from '@fixer/domain'
import { useState } from 'react'
import { BotonPanel, ErrorEnLinea, Seccion, claseCampo } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { PaginaPanel } from './pagina-panel'

/** `/panel/quejas`: acuse en 1 día hábil y respuesta en 5. */
export function QuejasPanel() {
  const { actor } = usePanel()
  const quejas = useConsulta('quejas-equipo', async (r) => {
    const q = await r.listarQuejas(actor)
    return q.ok ? q.valor : []
  })
  const ahora = new Date().toISOString()
  const abiertas = (quejas ?? []).filter((q) => !q.resueltaEn)
  const cerradas = (quejas ?? []).filter((q) => q.resueltaEn)
  return (
    <PaginaPanel titulo="Quejas" texto="Confirmar de recibido en 1 día hábil y responder en 5.">
      <Seccion titulo={`Abiertas (${abiertas.length})`}>
        {abiertas.length === 0 ? <p className="text-mut">No hay quejas abiertas.</p> : abiertas.map((q) => <Fila key={q.id} q={q} ahora={ahora} />)}
      </Seccion>
      <Seccion titulo={`Resueltas (${cerradas.length})`}>
        {cerradas.map((q) => (
          <p key={q.id} className="border-t border-line py-2 text-[15px]">
            {q.texto} <span className="text-mut">· {q.resolucion}</span>
          </p>
        ))}
      </Seccion>
    </PaginaPanel>
  )
}

function Fila({ q, ahora }: { q: Queja; ahora: string }) {
  const { actor } = usePanel()
  const [resolucion, setResolucion] = useState('')
  const [error, setError] = useState<string | null>(null)
  const vencidaAcuse = !q.acuseEn && q.venceAcuse < ahora
  const vencidaResp = q.venceResolucion < ahora
  return (
    <div className="mt-2 rounded-control border border-line p-3">
      <p className="text-[15px]">{q.texto}</p>
      <p className="mt-1 text-[13px] text-mut">
        {q.canal} · {formatoFechaHora(q.creadaEn)} · acuse antes de {formatoFechaHora(q.venceAcuse)} · respuesta antes de {formatoFechaHora(q.venceResolucion)}
      </p>
      {(vencidaAcuse || vencidaResp) && <p className="mt-1 font-semibold text-coral-d">Plazo vencido</p>}
      {!q.acuseEn && (
        <div className="mt-2">
          <BotonPanel variante="secundario" onClick={async () => { const r = await repositorio().acusarQueja(q.id, actor); if (!r.ok) setError(r.error.mensaje) }}>
            Confirmar de recibido
          </BotonPanel>
        </div>
      )}
      <label htmlFor={`res-${q.id}`} className="mt-2 block text-[12.5px] font-semibold text-mut">
        Respuesta al cliente
      </label>
      <textarea id={`res-${q.id}`} rows={2} value={resolucion} onChange={(e) => setResolucion(e.target.value)} className={claseCampo} />
      <ErrorEnLinea>{error}</ErrorEnLinea>
      <div className="mt-2">
        <BotonPanel disabled={resolucion.trim().length < 3} onClick={async () => { const r = await repositorio().resolverQueja(q.id, resolucion.trim(), actor); if (!r.ok) setError(r.error.mensaje) }}>
          Resolver
        </BotonPanel>
      </div>
    </div>
  )
}
