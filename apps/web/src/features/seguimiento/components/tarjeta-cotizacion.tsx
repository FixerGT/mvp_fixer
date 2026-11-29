'use client'

import {
  FIXO_CONFIG,
  cotizacionVigente,
  formatoFechaHora,
  formatoQ,
  puede,
  type Solicitud,
} from '@fixer/domain'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { useAccionCliente } from '../hooks/use-seguimiento'

export function TarjetaCotizacion({
  solicitud: s,
  principal,
}: {
  solicitud: Solicitud
  principal: boolean
}) {
  const { ejecutar, enviando, error } = useAccionCliente(s)
  const vigente = cotizacionVigente(s)
  if (!vigente) return null

  const anteriores = s.cotizaciones.filter((c) => !c.vigente).reverse()
  const porAceptar = puede(s, 'aceptar_cotizacion', 'cliente', FIXO_CONFIG).ok

  return (
    <section
      aria-labelledby="cotizacion-titulo"
      className={`rounded-card bg-white p-5 sm:p-6 ${porAceptar ? 'border-2 border-anil shadow-[0_12px_32px_-18px_rgb(59_51_230/0.55)]' : 'border border-line'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id="cotizacion-titulo" className="font-ui text-lg font-bold tracking-tight">
          {porAceptar ? 'Tu cotización' : 'Precio acordado'}
        </h2>
        <span className="rounded-full bg-soft px-2.5 py-0.5 text-[13px] font-semibold text-mut">
          Versión {vigente.version}
        </span>
      </div>

      {anteriores.length > 0 && porAceptar && (
        <p className="mt-3 rounded-control bg-sol-l px-3 py-2 text-[15px] font-semibold text-sol-d">
          Actualizamos tu cotización
        </p>
      )}

      <p className="mt-4 text-[40px] leading-none font-bold tracking-tight tabular-nums text-ink">
        {formatoQ(vigente.montoCentavos)}
      </p>
      <p className="mt-2 text-[15px] text-mut">{vigente.detalle}</p>

      {vigente.aceptadaEn && (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-ok">
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          Aceptada el {formatoFechaHora(vigente.aceptadaEn)}
        </p>
      )}

      {anteriores.length > 0 && (
        <details className="group mt-4 rounded-control border border-line">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-[15px] font-semibold text-anil [&::-webkit-details-marker]:hidden">
            {anteriores.length === 1
              ? 'Ver versión anterior'
              : `Ver ${anteriores.length} versiones anteriores`}
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="h-4 w-4 transition-transform group-open:rotate-180"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </summary>
          <ul className="divide-y divide-line border-t border-line">
            {anteriores.map((c) => (
              <li key={c.version} className="px-4 py-3">
                <p className="flex justify-between gap-3 text-[15px]">
                  <span className="font-semibold text-mut">Versión {c.version}</span>
                  <span className="tabular-nums text-mut line-through">
                    {formatoQ(c.montoCentavos)}
                  </span>
                </p>
                <p className="text-sm text-mut">{c.detalle}</p>
                <p className="text-[13px] tabular-nums text-mut">{formatoFechaHora(c.creadaEn)}</p>
              </li>
            ))}
          </ul>
        </details>
      )}

      {porAceptar && (
        <div className="mt-5">
          <Boton
            variante={principal ? 'principal' : 'secundario'}
            className="w-full"
            disabled={enviando}
            aria-busy={enviando}
            onClick={() => void ejecutar({ tipo: 'aceptar_cotizacion', version: vigente.version })}
          >
            {enviando ? 'Aceptando…' : 'Aceptar cotización'}
          </Boton>
          <p className="mt-2 text-center text-sm text-mut">Después te mostramos cómo pagar.</p>
          <Alerta mensaje={error} className="mt-3" />
        </div>
      )}
    </section>
  )
}
