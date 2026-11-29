import { P } from './paleta'

const c = { stroke: P.tinta, strokeWidth: 2.4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

interface Persona {
  fondo: string
  piel: string
  sombra: string
  pelo: string
  ropa: string
  /** Peinado: corto, cola o rizos. */
  peinado: 'corto' | 'cola' | 'rizos'
  auricular?: boolean
  lentes?: boolean
}

function Busto({ p, x }: { p: Persona; x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <circle cx="60" cy="60" r="58" fill={p.fondo} {...c} />
      <g clipPath="url(#equipo-circulo)">
        <path d="M14 124 C16 96 34 84 60 84 C86 84 104 96 106 124 Z" fill={p.ropa} {...c} />
        <path d="M52 70 L68 70 L68 88 C64 92 56 92 52 88 Z" fill={p.sombra} {...c} />
        {p.peinado === 'cola' && <path d="M78 40 C92 44 96 62 88 78 C84 66 80 56 76 50 Z" fill={p.pelo} {...c} />}
        {p.peinado === 'rizos' && (
          <path d="M34 50 C28 30 44 16 60 18 C78 16 92 30 86 50 C92 58 88 70 82 72 L38 72 C32 70 28 58 34 50 Z" fill={p.pelo} {...c} />
        )}
        <path d="M40 48 C40 34 49 26 60 26 C71 26 80 34 80 48 C80 62 72 74 60 74 C48 74 40 62 40 48 Z" fill={p.piel} {...c} />
        <path d="M70 40 C78 48 78 62 70 70 C74 60 74 50 70 40 Z" fill={p.sombra} />
        {p.peinado === 'corto' && <path d="M39 46 C37 30 48 22 61 22 C73 22 83 30 81 46 C76 38 66 34 56 36 C50 37 44 40 39 46 Z" fill={p.pelo} {...c} />}
        {p.peinado === 'cola' && <path d="M39 48 C36 32 46 22 60 22 C74 22 84 32 81 46 C74 36 62 34 50 38 C46 40 42 44 39 48 Z" fill={p.pelo} {...c} />}
        <circle cx="53" cy="50" r="2" fill={P.tinta} />
        <circle cx="67" cy="50" r="2" fill={P.tinta} />
        <path d="M54 61 Q60 65 66 61" stroke={P.tinta} strokeWidth="2" fill="none" strokeLinecap="round" />
        {p.lentes && (
          <g fill="none" stroke={P.tinta} strokeWidth="2">
            <circle cx="53" cy="50" r="6.5" />
            <circle cx="67" cy="50" r="6.5" />
            <path d="M59.5 50 L60.5 50" />
          </g>
        )}
        {p.auricular && (
          <g>
            <path d="M38 50 C38 30 82 30 82 50" stroke={P.tinta} strokeWidth="4" fill="none" strokeLinecap="round" />
            <rect x="33" y="44" width="10" height="16" rx="4" fill={P.guante} {...c} strokeWidth={2} />
            <path d="M38 60 C40 70 46 72 52 70" stroke={P.tinta} strokeWidth="2.4" fill="none" strokeLinecap="round" />
          </g>
        )}
      </g>
    </g>
  )
}

const PERSONAS: Persona[] = [
  { fondo: P.panoleta, piel: '#C98E66', sombra: '#A86E4B', pelo: '#2A1C18', ropa: P.chaqueta, peinado: 'cola', auricular: true },
  { fondo: P.guante, piel: '#9A6340', sombra: '#7B4A2E', pelo: '#3B3431', ropa: '#FFFFFF', peinado: 'corto', lentes: true },
  { fondo: '#C9C5FF', piel: '#D9A37C', sombra: '#B98058', pelo: '#4A2E22', ropa: P.textilVerde, peinado: 'rizos' },
]

/** Tres personas del equipo de Fixer, dibujadas a mano. */
export function EquipoFixer({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 330 124" className={className} aria-hidden>
      <defs>
        <clipPath id="equipo-circulo">
          <circle cx="60" cy="60" r="57" />
        </clipPath>
      </defs>
      {PERSONAS.map((p, i) => (
        <Busto key={i} p={p} x={i * 102} />
      ))}
    </svg>
  )
}
