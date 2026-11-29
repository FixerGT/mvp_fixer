import { ETIQUETA_ESTADO, formatoFechaHora, type Solicitud } from '@fixer/domain'
import { DETALLE_PASO } from '../content/textos'
import { detallePasoVerificacion, pasosLineaTiempo } from '../model/seguimiento'
import { Tarjeta } from './tarjeta'

export function LineaTiempo({ solicitud }: { solicitud: Solicitud }) {
  const pasos = pasosLineaTiempo(solicitud)
  const cancelacion = solicitud.estado === 'cancelada' ? solicitud.cancelacion : null
  const visibles = cancelacion ? pasos.filter((p) => p.alcanzado) : pasos

  return (
    <Tarjeta id="linea-tiempo" titulo="Avance">
      <ol className="mt-4">
        {visibles.map((p, i) => {
          const ultimo = i === visibles.length - 1 && !cancelacion
          const siguienteAlcanzado = visibles[i + 1]?.alcanzado ?? true
          const detalle =
            detallePasoVerificacion(solicitud, p.estado) ?? DETALLE_PASO[p.estado]
          return (
            <li
              key={p.estado}
              aria-current={p.actual ? 'step' : undefined}
              className="relative flex gap-3.5 pb-5 last:pb-0"
            >
              {!ultimo && (
                <span
                  aria-hidden
                  className={`absolute top-7 bottom-0 left-[13px] w-0.5 ${siguienteAlcanzado ? 'bg-anil' : 'bg-line'}`}
                />
              )}
              <Punto alcanzado={p.alcanzado} actual={p.actual && p.estado !== 'cerrada'} />
              <div className="min-w-0 pt-0.5">
                <p className={`text-[15px] font-semibold ${p.alcanzado ? 'text-ink' : 'text-mut'}`}>
                  {etiquetaPaso(p.estado, solicitud)}
                  <span className="sr-only">
                    {p.actual ? ' (ahora)' : p.alcanzado ? ' (hecho)' : ' (pendiente)'}
                  </span>
                </p>
                <p className="text-sm text-mut">{detalle}</p>
                {p.en && (
                  <p className="mt-0.5 text-[13px] tabular-nums text-mut">
                    {formatoFechaHora(p.en)}
                  </p>
                )}
              </div>
            </li>
          )
        })}
        {cancelacion && (
          <li aria-current="step" className="relative flex gap-3.5">
            <span
              aria-hidden
              className="relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-coral-d text-white"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
              >
                <path d="M7 7l10 10M17 7L7 17" />
              </svg>
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-[15px] font-semibold text-coral-d">{ETIQUETA_ESTADO.cancelada}</p>
              <p className="text-[13px] tabular-nums text-mut">
                {formatoFechaHora(cancelacion.en)}
              </p>
            </div>
          </li>
        )}
      </ol>
    </Tarjeta>
  )
}

function etiquetaPaso(estado: Solicitud['estado'], s: Solicitud): string {
  if (estado === 'en_curso' && s.verificacion.llegada) return 'Llegó'
  if (estado === 'finalizada' && s.verificacion.salida) return 'Terminó'
  if (
    estado === 'cerrada' &&
    (s.verificacion.confirmacion || s.verificacion.ventanaHasta)
  ) {
    return 'Confirmado'
  }
  return ETIQUETA_ESTADO[estado]
}

function Punto({ alcanzado, actual }: { alcanzado: boolean; actual: boolean }) {
  if (actual) {
    return (
      <span
        aria-hidden
        className="relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-anil ring-4 ring-anil-l"
      >
        <span className="h-2.5 w-2.5 rounded-full bg-white" />
      </span>
    )
  }
  if (alcanzado) {
    return (
      <span
        aria-hidden
        className="relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-anil text-white"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
    )
  }
  return (
    <span
      aria-hidden
      className="relative z-10 h-7 w-7 shrink-0 rounded-full border-2 border-line bg-white"
    />
  )
}