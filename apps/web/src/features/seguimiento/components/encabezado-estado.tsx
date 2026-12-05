'use client'

import { ETIQUETA_ESTADO, formatoFechaHora, type Solicitud } from '@fixer/domain'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { queSigue } from '../model/que-sigue'

export function EncabezadoEstado({
  solicitud: s,
  nombreServicio,
  personal = null,
}: {
  solicitud: Solicitud
  nombreServicio: string | undefined
  /** Nombre de pila de la persona asignada, para decir «Rosa llega mañana…». */
  personal?: string | null
}) {
  const ahora = useAhora().toISOString()
  const cancelada = s.estado === 'cancelada'
  const terminado = s.estado === 'finalizada' || s.estado === 'cerrada'
  const tono = cancelada
    ? 'bg-coral-l text-coral-d'
    : terminado
      ? 'bg-ok-l text-ok'
      : 'bg-anil-l text-anil'

  return (
    <header>
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${tono}`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {cancelada ? (
              <path d="M7 7l10 10M17 7L7 17" />
            ) : terminado ? (
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            ) : (
              <>
                <circle cx="12" cy="12" r="8.5" />
                <path d="M12 7.5V12l3 2" />
              </>
            )}
          </svg>
        </span>
        <h1 className="font-ui text-[28px] font-bold leading-tight tracking-tight sm:text-[32px]">
          {ETIQUETA_ESTADO[s.estado]}
        </h1>
      </div>
      <p className="mt-3 text-[17px] leading-snug text-ink">{queSigue(s, ahora, personal)}</p>
      <p className="mt-1.5 text-[15px] text-mut">
        <span className="font-semibold tabular-nums text-ink">{s.codigo}</span>
        {nombreServicio && <> · {nombreServicio}</>}
      </p>

      {cancelada && s.cancelacion && (
        <div className="mt-4 rounded-control border border-coral-d/25 bg-coral-l/60 px-4 py-3 text-[15px]">
          <p className="font-semibold text-coral-d">Motivo: {s.cancelacion.motivo}</p>
          <p className="mt-0.5 text-sm text-mut">
            Cancelada el {formatoFechaHora(s.cancelacion.en)}
          </p>
        </div>
      )}
    </header>
  )
}
