'use client'

import type { Inmueble } from '@fixer/domain'
import { useId, useMemo, type CSSProperties } from 'react'
import {
  H,
  TRAZO,
  VIEW_H,
  VIEW_W,
  destello4p,
  planHogar,
  type VentanaPlan,
} from '../model/isometria'

/** Ilustración isométrica parametrizada; SVG plano con colores de marca. */
export function CasaIsometrica({
  inmueble,
  metrosCuadrados = null,
  className = '',
  animar = true,
}: {
  inmueble: Inmueble
  metrosCuadrados?: number | null
  className?: string
  /** Animación sutil de ventanas; respeta prefers-reduced-motion vía motion-safe. */
  animar?: boolean
}) {
  const plan = useMemo(() => planHogar(inmueble, metrosCuadrados), [inmueble, metrosCuadrados])
  const rawId = useId().replace(/[^a-zA-Z0-9-]/g, '')
  const kf = `ventana-${rawId}`
  const hover = animar ? 'motion-safe:transition-transform motion-safe:duration-500 motion-safe:hover:scale-[1.02]' : ''

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={plan.ariaLabel}
      className={`block w-full max-w-[280px] ${hover} ${className}`}
    >
      {animar && (
        <style>{`
          @keyframes ${kf} {
            from { opacity: 0.2; }
            to { opacity: 1; }
          }
          @media (prefers-reduced-motion: reduce) {
            .hogar-ventana-${rawId} { animation: none !important; opacity: 1 !important; }
          }
        `}</style>
      )}
      <rect width={VIEW_W} height={VIEW_H} fill={H.fondo} rx="16" />

      {plan.extras
        .filter((e) => e.tipo === 'base')
        .map((e, i) => (
          <polygon key={`base-${i}`} points={e.datos.points as string} fill={e.datos.fill as string} {...TRAZO} />
        ))}

      {plan.extras
        .filter((e) => e.tipo === 'sombra')
        .map((e, i) => (
          <polygon
            key={`sombra-${i}`}
            points={e.datos.points as string}
            fill={e.datos.fill as string}
            fillOpacity={Number(e.datos.opacidad ?? 0.35)}
            stroke="none"
          />
        ))}

      <g>
        {plan.poligonos
          .filter((p) => p.capa < 10)
          .map((p, i) => (
            <polygon key={`mur-${i}`} points={p.points} fill={p.fill} {...(p.trazo ? TRAZO : { stroke: 'none' })} />
          ))}

        {plan.ventanas.map((v) => (
          <VentanaSvg key={v.id} ventana={v} animar={animar} kf={kf} clase={`hogar-ventana-${rawId}`} />
        ))}

        {plan.puerta && <polygon points={plan.puerta.points} fill={plan.puerta.fill} {...TRAZO} />}

        {plan.poligonos
          .filter((p) => p.capa >= 10)
          .map((p, i) => (
            <polygon key={`tec-${i}`} points={p.points} fill={p.fill} {...(p.trazo ? TRAZO : { stroke: 'none' })} />
          ))}

        {plan.extras.map((e, i) => {
          if (e.tipo === 'destello') {
            const cx = e.datos.cx as number
            const cy = e.datos.cy as number
            const r = e.datos.r as number
            return (
              <path
                key={`ex-${i}`}
                d={destello4p(cx, cy, r)}
                fill={e.datos.fill as string}
                stroke={H.tinta}
                strokeWidth={1.4}
                strokeLinejoin="round"
              />
            )
          }
          if (e.tipo === 'pin') {
            const cx = e.datos.cx as number
            const cy = e.datos.cy as number
            return (
              <g key={`ex-${i}`}>
                <path
                  d={`M${cx} ${cy - 10} C${cx - 4} ${cy - 2} ${cx - 4} ${cy + 4} ${cx} ${cy + 8} C${cx + 4} ${cy + 4} ${cx + 4} ${cy - 2} ${cx} ${cy - 10}Z`}
                  fill={H.anil}
                  {...TRAZO}
                />
                <circle cx={cx} cy={cy + 1} r={3.5} fill={H.paredLuz} {...TRAZO} />
              </g>
            )
          }
          if (e.tipo === 'arbusto') {
            const cx = e.datos.cx as number
            const cy = e.datos.cy as number
            return (
              <g key={`ex-${i}`}>
                <ellipse cx={cx} cy={cy - 6} rx={11} ry={9} fill={H.planta} {...TRAZO} />
                <ellipse cx={cx + 6} cy={cy - 4} rx={8} ry={7} fill={H.plantaSombra} {...TRAZO} />
                <path d={`M${cx - 7} ${cy + 2} L${cx + 7} ${cy + 2} L${cx + 5} ${cy + 10} L${cx - 5} ${cy + 10}Z`} fill={H.maceta} {...TRAZO} />
              </g>
            )
          }
          if (e.tipo === 'casita') {
            const cx = e.datos.cx as number
            const cy = e.datos.cy as number
            return (
              <g key={`ex-${i}`}>
                <rect x={cx - 12} y={cy - 4} width={24} height={14} rx={3} fill={H.coral} {...TRAZO} />
                <path d={`M${cx - 14} ${cy - 4} L${cx} ${cy - 14} L${cx + 14} ${cy - 4}Z`} fill={H.sol} {...TRAZO} />
                <ellipse cx={cx + 10} cy={cy + 2} rx={5} ry={4} fill={H.perro} {...TRAZO} />
                <circle cx={cx + 12} cy={cy} r={1.2} fill={H.tinta} />
              </g>
            )
          }
          return null
        })}
      </g>
    </svg>
  )
}

function VentanaSvg({
  ventana,
  animar,
  kf,
  clase,
}: {
  ventana: VentanaPlan
  animar: boolean
  kf: string
  clase: string
}) {
  const esBano = ventana.tipo === 'bano'
  const tenue = ventana.tipo === 'apartamentoTenue'
  const destacado = ventana.tipo === 'apartamento'
  const fillVidrio = destacado ? H.vidrioSol : tenue ? H.paredMedio : H.vidrio
  const strokeMarco = destacado ? H.anil : H.tinta
  const anim: CSSProperties | undefined =
    animar ?
      {
        animation: `${kf} 600ms ease-out ${ventana.indiceAnimacion * 80}ms both`,
        opacity: tenue ? 0.5 : undefined,
      }
    : undefined

  if (esBano) {
    const [cx, cy] = ventana.points.split(' r')[0].split(',').map(Number)
    const r = Number(ventana.points.split(' r')[1])
    return (
      <g className={clase} style={anim}>
        <circle cx={cx} cy={cy} r={r} fill={H.vidrio} {...TRAZO} />
      </g>
    )
  }

  return (
    <g className={clase} style={anim}>
      <polygon
        points={ventana.points}
        fill={fillVidrio}
        stroke={strokeMarco}
        strokeWidth={1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </g>
  )
}