import type { SVGProps } from 'react'

/**
 * Don Neto pensativo, versión pequeña para estados vacíos.
 * Toma el color de fondo de `currentColor` (usa `text-anil-l`). Es decorativo.
 */
export function DonNetoVacio(p: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 96 96" fill="none" aria-hidden focusable="false" {...p}>
      <circle cx="48" cy="48" r="46" fill="currentColor" />
      <path d="M16 88c2-16 14-24 32-24s30 8 32 24" fill="var(--anil)" />
      <path d="M40 66l8 9 8-9" stroke="var(--anil-d)" strokeWidth="2" strokeLinejoin="round" />
      <rect
        x="42"
        y="56"
        width="12"
        height="10"
        rx="3"
        fill="#fff"
        stroke="var(--anil-d)"
        strokeWidth="2"
      />
      <ellipse cx="48" cy="42" rx="15" ry="17" fill="#fff" stroke="var(--anil-d)" strokeWidth="2" />
      <path
        d="M32 38c1-12 8-18 16-18s15 6 16 18c-9-4-23-4-32 0z"
        fill="var(--sol)"
        stroke="var(--anil-d)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="42" cy="44" r="1.8" fill="var(--anil-d)" />
      <circle cx="54" cy="44" r="1.8" fill="var(--anil-d)" />
      <path d="M43 53c3 2 7 2 10 0" stroke="var(--anil-d)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="69" cy="30" r="2" fill="var(--anil)" />
      <circle cx="75" cy="23" r="3" fill="var(--anil)" />
      <circle cx="82" cy="13" r="5.5" fill="var(--anil)" />
    </svg>
  )
}
