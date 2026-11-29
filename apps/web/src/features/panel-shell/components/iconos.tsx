import type { SVGProps } from 'react'

/* Íconos de línea, decorativos (aria-hidden). El texto del botón o enlace da el nombre. */

function Icono({ children, ...p }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
      {...p}
    >
      {children}
    </svg>
  )
}

export const IconoResumen = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </Icono>
)

export const IconoAgenda = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
    <path d="M8 14.5h3" />
  </Icono>
)

export const IconoEnlaceExterno = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <path d="M14 4h6v6M20 4l-9 9" />
    <path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />
  </Icono>
)

export const IconoAyuda = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9a2.5 2.5 0 0 1 4.6 1.2c0 1.7-2.1 2-2.1 3.3M12 17.5h.01" />
  </Icono>
)

export const IconoBandeja = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <path d="M4 13h4l2 3h4l2-3h4" />
    <path d="M5.5 5h13L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5z" />
  </Icono>
)

export const IconoCasa = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <path d="M4 10.5V19a1.5 1.5 0 0 0 1.5 1.5H9V15h6v5.5h3.5A1.5 1.5 0 0 0 20 19v-8.5" />
    <path d="M3 11.5 12 4l9 7.5" />
  </Icono>
)

/** Persona con insignia (postulación de proveedora). */
export const IconoPostulacion = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 20c.8-3.2 3-5 6-5s5.2 1.8 6 5" />
    <path d="M17.5 6.5h4v4h-4z" />
    <path d="M19.5 5.5v6M17 7.5h5" />
  </Icono>
)

export const IconoCampana = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <path d="M18 16v-5a6 6 0 1 0-12 0v5l-1.5 2.5h15z" />
    <path d="M9.5 19a2.5 2.5 0 0 0 5 0" />
  </Icono>
)

export const IconoPanelColapsar = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <path d="M9 4v16M5 7 9 4 5 1M15 12H4" />
  </Icono>
)

export const IconoPanelExpandir = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <path d="M15 4v16M19 7 15 4 19 1M4 12h11" />
  </Icono>
)

export const IconoPersonas = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.7-3.4 3.3-5.5 6.5-5.5s5.8 2.1 6.5 5.5" />
    <path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.6.8 2.7 2.6 3 5.2" />
  </Icono>
)

export const IconoBitacora = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <path d="M6 3h10l4 4v14H6z" />
    <path d="M10 11h6M10 15h6M10 7h2" />
  </Icono>
)

export const IconoAjustes = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </Icono>
)

export const IconoReiniciar = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </Icono>
)

export const IconoAtras = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <path d="M15 18l-6-6 6-6" />
  </Icono>
)

export const IconoBuscar = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </Icono>
)

export const IconoReloj = (p: SVGProps<SVGSVGElement>) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icono>
)

export const IconoWhatsApp = (p: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="currentColor"
    aria-hidden
    focusable="false"
    {...p}
  >
    <path d="M12 2.2A9.8 9.8 0 0 0 3.6 17l-1.4 4.9 5-1.3A9.8 9.8 0 1 0 12 2.2zm0 17.9c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.1 8.1 0 1 1 12 20.1zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" />
  </svg>
)

export const IconoEstrella = ({ llena, ...p }: SVGProps<SVGSVGElement> & { llena: boolean }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden focusable="false" {...p}>
    <path
      d="M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z"
      fill={llena ? 'var(--sol)' : 'none'}
      stroke={llena ? 'var(--sol-d)' : 'var(--line)'}
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
)
