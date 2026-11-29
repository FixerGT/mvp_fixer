'use client'

import type { Inmueble } from '@fixer/domain'

/** Ilustración isométrica parametrizada; SVG puro con colores de marca. */
export function CasaIsometrica({
  inmueble,
  className = '',
  animar = true,
}: {
  inmueble: Inmueble
  className?: string
  /** Respeta prefers-reduced-motion en el contenedor padre. */
  animar?: boolean
}) {
  const ventanas = Math.min(8, Math.max(1, inmueble.habitaciones))
  const pisos = inmueble.tipo === 'apartamento' ? 3 : Math.min(4, inmueble.niveles)
  const esApto = inmueble.tipo === 'apartamento'
  const hover = animar ? 'motion-safe:transition-transform motion-safe:duration-500 motion-safe:hover:scale-[1.02]' : ''

  return (
    <svg
      viewBox="0 0 320 220"
      role="img"
      aria-label={`Vista de tu ${esApto ? 'apartamento' : 'casa'}`}
      className={`block w-full max-w-[280px] ${hover} ${className}`}
    >
      <defs>
        <linearGradient id="techo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--anil)" />
          <stop offset="100%" stopColor="var(--anil-d)" />
        </linearGradient>
        <linearGradient id="pared" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--soft)" />
          <stop offset="100%" stopColor="#e8e8f8" />
        </linearGradient>
      </defs>
      <rect width="320" height="220" fill="var(--bg)" rx="16" />
      {esApto ? (
        <Edificio ventanas={ventanas} pisos={pisos} banos={inmueble.banos} mascotas={inmueble.mascotas} />
      ) : (
        <Casa ventanas={ventanas} niveles={inmueble.niveles} banos={inmueble.banos} mascotas={inmueble.mascotas} />
      )}
    </svg>
  )
}

function Casa({
  ventanas,
  niveles,
  banos,
  mascotas,
}: {
  ventanas: number
  niveles: number
  banos: number
  mascotas: boolean
}) {
  const alto = niveles >= 2 ? 70 : 0
  return (
    <g transform="translate(40, 30)">
      <polygon points="120,40 240,90 120,140 0,90" fill="url(#techo)" />
      {niveles >= 2 && (
        <>
          <polygon points="80,90 200,140 200,70 80,20" fill="url(#pared)" stroke="var(--line)" />
          <polygon points="80,20 200,70 120,100 0,50" fill="url(#techo)" opacity="0.85" />
          <Ventanas x={95} y={45} n={Math.ceil(ventanas / 2)} piso="arriba" />
        </>
      )}
      <polygon points="40,140 160,190 160,120 40,70" fill="url(#pared)" stroke="var(--line)" />
      <polygon points="160,120 280,70 280,140 160,190" fill="#f0f0fa" stroke="var(--line)" />
      <Ventanas x={55} y={alto + 95} n={ventanas} piso="abajo" />
      {banos >= 2 && (
        <rect x="175" y={alto + 125} width="22" height="28" rx="4" fill="var(--anil-l)" stroke="var(--anil)" />
      )}
      <rect x="130" y={alto + 150} width="36" height="42" rx="6" fill="var(--anil-l)" stroke="var(--anil)" />
      {mascotas && (
        <circle cx="250" cy={alto + 165} r="7" fill="var(--sol)" stroke="var(--sol-d)" strokeWidth="2" />
      )}
    </g>
  )
}

function Edificio({
  ventanas,
  pisos,
  banos,
  mascotas,
}: {
  ventanas: number
  pisos: number
  banos: number
  mascotas: boolean
}) {
  const h = 120
  return (
    <g transform="translate(70, 35)">
      <polygon points="40,60 180,10 180,130 40,180" fill="url(#pared)" stroke="var(--line)" />
      <polygon points="180,10 280,60 280,180 180,130" fill="#f0f0fa" stroke="var(--line)" />
      {Array.from({ length: Math.min(pisos, 4) }).map((_, i) => (
        <Ventanas key={i} x={200} y={40 + i * 32} n={Math.max(1, Math.ceil(ventanas / pisos))} piso={`p${i}`} />
      ))}
      <rect x="55" y={h - 20} width="50" height="55" rx="6" fill="var(--anil-l)" stroke="var(--anil)" />
      {banos >= 2 && <rect x="120" y={h} width="20" height="24" rx="3" fill="var(--coral-l)" stroke="var(--coral-d)" />}
      {mascotas && <circle cx="95" cy={h + 8} r="6" fill="var(--sol)" />}
    </g>
  )
}

function Ventanas({ x, y, n, piso }: { x: number; y: number; n: number; piso: string }) {
  const cols = Math.min(4, n)
  const items = []
  for (let i = 0; i < n; i++) {
    const col = i % cols
    const fila = Math.floor(i / cols)
    items.push(
      <rect
        key={`${piso}-${i}`}
        x={x + col * 26}
        y={y + fila * 22}
        width="18"
        height="14"
        rx="2"
        fill="var(--anil-l)"
        stroke="var(--anil)"
        strokeWidth="1.5"
      />,
    )
  }
  return <g>{items}</g>
}