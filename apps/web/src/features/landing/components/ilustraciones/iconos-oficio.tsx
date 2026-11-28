import type { OficioId } from '@fixer/domain'
import type { ReactNode } from 'react'

/** Iconos de oficio dibujados a mano: un solo trazo de 2.5 y puntas redondas. */
const trazos: Record<OficioId | 'otro', ReactNode> = {
  limpieza: (
    <>
      <path d="M36 5 L23 27" />
      <path d="M15 24 L29 31" />
      <path d="M14 27 L30 35 L25 44 L5 36 Z" />
      <path d="M12 37 L16 30 M18 39 L21 32 M23 41 L25 34" />
    </>
  ),
  plomeria: (
    <>
      <path d="M5 13 H22 C28 13 31 16 31 22 V43" />
      <path d="M5 21 H20 C22 21 23 22 23 24 V43" />
      <path d="M3 9 V25 M20 39 H34" />
      <path d="M40 22 C40 22 35 28 35 31 C35 34 37 36 40 36 C43 36 45 34 45 31 C45 28 40 22 40 22 Z" />
    </>
  ),
  electricidad: (
    <>
      <path d="M27 4 L12 27 H24 L20 44 L37 19 H25 Z" />
      <path d="M40 8 L43 5 M42 14 H46 M8 34 L5 37" />
    </>
  ),
  albanileria: (
    <>
      <path d="M4 30 H26 V44 H4 Z M4 37 H26 M15 30 V37 M10 37 V44 M20 37 V44" />
      <path d="M30 22 L44 8 M37 15 L44 22 L30 22 Z" />
      <path d="M44 8 L46 6" />
    </>
  ),
  otro: (
    <>
      <circle cx="24" cy="24" r="18" strokeDasharray="4 5" />
      <path d="M24 16 V32 M16 24 H32" />
    </>
  ),
}

export function IconoOficio({ oficio, className }: { oficio: OficioId | 'otro'; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {trazos[oficio]}
    </svg>
  )
}
