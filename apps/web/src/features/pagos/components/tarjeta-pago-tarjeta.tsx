'use client'

import { enlaceDePagoValido, formatoFechaHora, formatoQ, saldoDisponible, type Solicitud } from '@fixer/domain'
import { useAccionCliente } from '@/features/seguimiento/hooks/use-seguimiento'
import { Tarjeta } from '@/features/seguimiento/components/tarjeta'
import { useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton, claseBoton } from '@/shared/ui/boton'

const REEMBOLSO: Record<string, string> = { tarjeta: 'a tu tarjeta', credito: 'como saldo a favor' }

/**
 * Pago de la reserva con tarjeta. El equipo manda el enlace de pago; aquí se ve su estado, se paga
 * y se aplica el saldo a favor. Nunca se pide ni se guarda un dato de la tarjeta en Fixer.
 */
export function TarjetaPagoTarjeta({ solicitud: s, clienteId }: { solicitud: Solicitud; clienteId?: string }) {
  const pago = s.pago
  const { ejecutar, enviando, error } = useAccionCliente(s)
  const creditos = useConsulta(clienteId ? `creditos:${clienteId}` : 'creditos:off', async (r) => {
    if (!clienteId) return null
    const c = await r.listarCreditos(clienteId, { tipo: 'cliente', id: clienteId, nombre: '' })
    return c.ok ? c.valor : null
  })
  const factura = useConsulta(clienteId ? `factura:${s.id}` : 'factura:off', async (r) => {
    if (!clienteId || pago?.estado !== 'pagado') return null
    const f = await r.facturaDeSolicitud(s.id, { tipo: 'cliente', id: clienteId, nombre: '' })
    return f.ok ? f.valor : null
  })
  if (!pago || s.estado === 'cancelada') return null

  const saldo = creditos ? saldoDisponible(creditos.creditos, s.clienteId, new Date().toISOString()) : 0
  const porPagar = pago.estado === 'pendiente' || pago.estado === 'enlace_enviado'
  const enlace = pago.enlace && enlaceDePagoValido(pago.enlace.url) ? pago.enlace : null

  return (
    <Tarjeta id="pago" titulo={porPagar ? 'Paga tu reserva' : 'Pago'} destacada={porPagar}>
      {pago.estado === 'pendiente' && (
        <p className="mt-2 text-[15px] text-mut">
          Falta el pago de {formatoQ(pago.montoCentavos)}. Nuestro equipo te manda el enlace para pagar con tarjeta; tu reserva
          queda confirmada al pagar.
        </p>
      )}
      {pago.estado === 'enlace_enviado' && enlace && (
        <>
          <p className="mt-2 text-[15px] text-mut">
            Paga {formatoQ(pago.montoCentavos)} con tarjeta. Sin recargo. Tu reserva queda confirmada al pagar.
          </p>
          <a
            href={enlace.url}
            target="_blank"
            rel="noopener noreferrer"
            className={claseBoton('principal', 'mt-4 w-full sm:w-auto')}
          >
            Pagar con tarjeta
          </a>
          {enlace.venceEn && <p className="mt-2 text-sm text-mut">El enlace vence el {formatoFechaHora(enlace.venceEn)}.</p>}
        </>
      )}
      {pago.estado === 'pagado' && (
        <p className="mt-2 rounded-control bg-ok-l px-4 py-3 text-[15px] font-semibold text-ok">
          Pagado el {pago.pagadoEn ? formatoFechaHora(pago.pagadoEn) : ''}.
          {pago.creditoAplicadoCentavos > 0 && ` Usaste ${formatoQ(pago.creditoAplicadoCentavos)} de saldo a favor.`}
        </p>
      )}
      {(pago.estado === 'reembolsado' || pago.estado === 'reembolsado_parcial') && (
        <ul className="mt-2 grid gap-1 text-[15px]">
          {pago.reembolsos.map((r) => (
            <li key={`${r.en}-${r.referencia}`} className="rounded-control bg-soft px-4 py-2">
              Te devolvimos {formatoQ(r.montoCentavos)} {REEMBOLSO[r.destino ?? 'tarjeta']} el {formatoFechaHora(r.en)}.
            </li>
          ))}
        </ul>
      )}
      {pago.estado === 'pagado' && (
        <p className="mt-3 text-[15px] text-mut">
          {factura?.estado === 'emitida'
            ? `Tu factura: serie ${factura.serie}, número ${factura.numero}.`
            : 'Estamos preparando tu factura.'}
        </p>
      )}
      {porPagar && saldo > 0 && (
        <div className="mt-4 rounded-control border border-line p-4">
          <p className="text-[15px]">
            Tienes <strong>{formatoQ(saldo)}</strong> de saldo a favor.
          </p>
          <Boton variante="secundario" className="mt-3" disabled={enviando} onClick={() => void ejecutar({ tipo: 'aplicar_credito' })}>
            {enviando ? 'Aplicando…' : 'Usar mi saldo'}
          </Boton>
        </div>
      )}
      <Alerta mensaje={error} className="mt-3" />
    </Tarjeta>
  )
}
