import { esPedidaPorTelefono, type Solicitud } from '@fixer/domain'
import { POR_TELEFONO } from '../content/textos'

/** Marca de las solicitudes que pidió el equipo durante una llamada. */
export function ChipPorTelefono({ s, className = '' }: { s: Pick<Solicitud, 'origen'>; className?: string }) {
  if (!esPedidaPorTelefono(s)) return null
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-sol-l px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap text-sol-d ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        width="13"
        height="13"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        focusable="false"
      >
        <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
      </svg>
      {POR_TELEFONO}
    </span>
  )
}
