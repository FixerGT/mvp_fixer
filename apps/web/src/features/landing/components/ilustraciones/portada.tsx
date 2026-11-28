import { DonNeto } from './don-neto'
import { destello } from './destello'
import { P } from './paleta'

/** Ilustración del hero: Don Neto bajo el techo del logo de Fixer. */
export function Portada({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 600 560"
      role="img"
      aria-label="Don Neto, de pañoleta amarilla y chaqueta añil con la casa de Fixer, saluda con la escoba en la mano bajo el techo del logo."
      className={className}
    >
      <ellipse cx="320" cy="540" rx="250" ry="14" fill={P.tinta} opacity="0.07" />
      <g fill="none" stroke={P.chaqueta} strokeWidth="26" strokeLinecap="round" strokeLinejoin="round">
        <path d="M24 292 L320 52 L578 262" />
        <path d="M168 172 V112 H226 V142" />
      </g>
      <g fill={P.chaqueta}>
        <rect x="92" y="330" width="44" height="44" rx="7" />
        <rect x="142" y="330" width="44" height="44" rx="7" />
        <rect x="92" y="380" width="44" height="44" rx="7" />
        <rect x="142" y="380" width="44" height="44" rx="7" />
      </g>
      <path d={destello(470, 150, 40)} fill={P.guante} />
      <path d={destello(530, 214, 17)} fill={P.panoleta} />
      <path d={destello(240, 262, 15)} fill={P.panoleta} />
      <g transform="translate(262 151) scale(1.15)">
        <DonNeto pose="parado" />
      </g>
    </svg>
  )
}
