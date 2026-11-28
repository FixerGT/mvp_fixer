import { LOGO } from '@fixer/brand'

interface LogoProps {
  /** Muestra la palabra "Fixer" junto a la casa. */
  conNombre?: boolean
  className?: string
  /** Para fondos oscuros: casa en blanco. */
  invertido?: boolean
  titulo?: string
}

/** Marca de Fixer: casa del logo oficial, recoloreada a la paleta. */
export function Logo({ conNombre = true, className, invertido = false, titulo = 'Fixer' }: LogoProps) {
  const casa = invertido ? '#FFFFFF' : LOGO.color.casa
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ''}`}>
      <svg
        viewBox={LOGO.viewBox}
        className="h-[1.4em] w-auto shrink-0"
        role={conNombre ? undefined : 'img'}
        aria-hidden={conNombre ? true : undefined}
        aria-label={conNombre ? undefined : titulo}
        data-logo
      >
        <g
          fill="none"
          stroke={casa}
          strokeWidth={LOGO.trazo}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={LOGO.techo} data-logo-techo />
          <path d={LOGO.chimenea} data-logo-chimenea />
        </g>
        {LOGO.ventana.map((v, i) => (
          <rect key={i} x={v.x} y={v.y} width={v.w} height={v.h} rx={v.r} fill={casa} data-logo-ventana />
        ))}
        {LOGO.destellos.map((d) => (
          <path key={d.rol} d={d.d} fill={d.color} data-logo-destello={d.rol} />
        ))}
      </svg>
      {conNombre && (
        <span
          className="font-head text-[1.25em] font-extrabold tracking-tight"
          style={{ color: invertido ? '#fff' : 'var(--ink)' }}
        >
          Fixer
        </span>
      )}
    </span>
  )
}
