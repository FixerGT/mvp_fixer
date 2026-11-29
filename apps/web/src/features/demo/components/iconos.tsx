import type { SVGProps } from 'react'

function Icono({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {children}
    </svg>
  )
}

export const IconoAnterior = () => (
  <Icono>
    <path d="m15 18-6-6 6-6" />
  </Icono>
)

export const IconoSiguiente = () => (
  <Icono>
    <path d="m9 18 6-6-6-6" />
  </Icono>
)

export const IconoRecargar = () => (
  <Icono>
    <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
    <path d="M21 3v5h-5" />
    <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
    <path d="M3 21v-5h5" />
  </Icono>
)

export const IconoCerrar = () => (
  <Icono>
    <path d="M18 6 6 18M6 6l12 12" />
  </Icono>
)

export const IconoDecisiones = () => (
  <Icono>
    <path d="M9 11l3 3 8-8" />
    <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
  </Icono>
)

export const IconoRayo = () => (
  <Icono>
    <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
  </Icono>
)
