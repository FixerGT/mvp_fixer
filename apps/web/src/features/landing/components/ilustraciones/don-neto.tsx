import { useId } from 'react'
import type { EstiloDe, Pieza } from '../../animations/estados'
import { P } from './paleta'

/**
 * Don Neto: trabajador guatemalteco de unos 48 años, dibujado a mano en SVG.
 * Pañoleta amarilla, chaqueta añil con la casa de Fixer, guantes coral
 * y cinta cruzada con patrón de textil guatemalteco.
 *
 * Coordenadas locales: unos 200 × 340, con los pies en y ≈ 338.
 * Grupos animables: `neto-cabeza`, `neto-barrer` (brazos + escoba barriendo)
 * y `neto-parado` (escoba en pie y mano saludando).
 */
interface DonNetoProps {
  /** Qué poses dibujar. 'ambas' para la animación (se alternan con opacidad). */
  pose?: 'barrer' | 'parado' | 'ambas'
  estilo?: EstiloDe
}

const contorno = { stroke: P.tinta, strokeWidth: 2.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

/** Brazo como tubo con contorno: primero la tinta, encima la tela. */
function Tubo({ d, color, ancho }: { d: string; color: string; ancho: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={P.tinta} strokeWidth={ancho + 4.4} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={ancho} strokeLinecap="round" strokeLinejoin="round" />
    </>
  )
}

/**
 * Caja invisible para fijar el punto de giro de los brazos en el hombro (120, 78):
 * su centro es el pivote y contiene todo el dibujo, así `50% 50%` cae siempre ahí.
 */
const AnclaHombro = () => <rect x={-80} y={-184} width={400} height={524} fill="none" stroke="none" />

function Escoba({ mango, cerdas }: { mango: string; cerdas: { casquillo: string; paja: string; lineas: string } }) {
  return (
    <g>
      <path d={mango} stroke={P.tinta} strokeWidth={8.5} strokeLinecap="round" fill="none" />
      <path d={mango} stroke={P.mango} strokeWidth={5} strokeLinecap="round" fill="none" />
      <path d={cerdas.paja} fill={P.paja} {...contorno} />
      <path d={cerdas.lineas} stroke={P.pajaSombra} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <path d={cerdas.casquillo} fill={P.casquillo} {...contorno} />
    </g>
  )
}

function Guante({ d, pulgar }: { d: string; pulgar?: string }) {
  return (
    <g>
      <path d={d} fill={P.guante} {...contorno} />
      {pulgar && <path d={pulgar} fill={P.guanteSombra} {...contorno} />}
    </g>
  )
}

export function DonNeto({ pose = 'parado', estilo }: DonNetoProps) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '')
  const textil = `textil-${id}`
  const pieza = (p: Pieza) => ({ 'data-pieza': p, style: estilo?.(p) })

  const barrer = (
    <g {...pieza('netoBarrer')}>
      <AnclaHombro />
      {/* Brazo de atrás: cruza el pecho hasta el mango */}
      <Tubo d="M148 82 C160 96 164 108 158 118 C154 124 149 126 144 126" color={P.chaquetaSombra} ancho={19} />
      <Escoba
        mango="M160 96 L18 312"
        cerdas={{
          casquillo: 'M4 298 L34 307 L30 318 L-1 309 Z',
          paja: 'M-1 309 L30 318 L40 338 L-34 336 Z',
          lineas: 'M6 313 L-14 335 M14 315 L0 336 M22 317 L16 337 M29 319 L30 337',
        }}
      />
      <Guante d="M134 118 C140 113 150 115 152 123 C153 131 146 135 139 134 C133 132 130 124 134 118 Z" pulgar="M138 120 C141 117 145 118 145 122" />
      {/* Brazo de enfrente */}
      <Tubo d="M100 86 C88 104 80 124 82 140 C84 158 91 174 96 184" color={P.chaqueta} ancho={21} />
      <path d="M95 94 C87 108 83 122 84 136" stroke={P.chaquetaLuz} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Guante d="M88 182 C95 176 106 180 108 189 C109 197 103 203 95 201 C88 199 85 190 88 182 Z" pulgar="M98 181 C103 178 108 182 106 186" />
    </g>
  )

  const parado = (
    <g {...pieza('netoParado')}>
      <AnclaHombro />
      <Escoba
        mango="M170 52 L172 298"
        cerdas={{
          casquillo: 'M159 292 L185 292 L186 304 L158 304 Z',
          paja: 'M158 304 L186 304 L200 338 L144 338 Z',
          lineas: 'M163 308 L156 336 M170 308 L168 337 M177 308 L181 337 M183 308 L192 336',
        }}
      />
      {/* Brazo de atrás sostiene la escoba */}
      <Tubo d="M150 82 C160 100 166 118 167 140" color={P.chaquetaSombra} ancho={19} />
      <Guante d="M160 136 C166 131 176 133 178 141 C179 149 173 153 166 152 C160 151 157 142 160 136 Z" pulgar="M164 137 C167 134 171 135 171 139" />
      {/* Brazo de enfrente saluda */}
      <Tubo d="M100 88 C88 96 76 104 70 104 C64 96 62 82 64 66" color={P.chaqueta} ancho={20} />
      <path d="M94 92 C85 98 77 102 72 101" stroke={P.chaquetaLuz} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Guante
        d="M55 60 C54 48 58 39 64 39 C67 34 74 36 74 42 C78 42 80 47 78 53 C77 60 74 66 66 67 C60 68 56 66 55 60 Z"
        pulgar="M74 52 C79 50 82 54 79 58"
      />
      <path d="M60 46 L60 56 M66 43 L66 54" stroke={P.guanteSombra} strokeWidth={1.6} strokeLinecap="round" />
    </g>
  )

  return (
    <g>
      <defs>
        <pattern id={textil} width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
          <rect width="18" height="18" fill={P.textilBase} />
          <path d="M0 4.5 L4.5 0.5 L9 4.5 L13.5 0.5 L18 4.5" stroke={P.textilSol} strokeWidth="1.8" fill="none" />
          <path d="M0 13.5 L4.5 17.5 L9 13.5 L13.5 17.5 L18 13.5" stroke={P.textilVerde} strokeWidth="1.8" fill="none" />
          <path d="M9 6 L12 9 L9 12 L6 9 Z" fill={P.textilBlanco} />
          <path d="M0 6.5 L2.5 9 L0 11.5 Z M18 6.5 L15.5 9 L18 11.5 Z" fill={P.textilAzul} />
          <circle cx="9" cy="9" r="1.1" fill={P.textilBase} />
        </pattern>
      </defs>

      {/* Sombra en el piso */}
      <ellipse cx="118" cy="338" rx="74" ry="7" fill={P.tinta} opacity="0.12" />

      {/* Piernas */}
      <path
        d="M124 194 L162 194 C163 230 160 250 158 266 L160 318 L134 318 L132 266 C128 246 126 222 124 194 Z"
        fill={P.pantalonSombra}
        {...contorno}
      />
      <path
        d="M90 194 L128 194 C128 224 124 246 118 264 L112 318 L86 318 C86 296 86 280 88 262 C88 240 88 214 90 194 Z"
        fill={P.pantalon}
        {...contorno}
      />
      <path d="M110 212 C108 236 106 252 104 266" stroke={P.pantalonSombra} strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* Zapatos */}
      <path d="M134 314 L160 314 C164 322 164 330 162 336 L126 336 C122 336 121 331 124 328 C126 320 128 316 134 314 Z" fill={P.zapato} {...contorno} />
      <path d="M84 314 L114 314 C116 322 116 330 114 336 L72 336 C68 336 66 332 68 328 C70 320 76 316 84 314 Z" fill={P.zapato} {...contorno} />

      {/* Chaqueta */}
      <path
        d="M82 84 C86 69 101 62 116 62 L130 62 C147 62 159 70 162 86 L163 156 C163 174 162 188 160 200 L90 200 C87 188 85 174 84 158 Z"
        fill={P.chaqueta}
        {...contorno}
      />
      <path d="M146 66 C156 72 160 80 160 86 L164 160 C165 176 165 190 164 200 L148 200 C151 160 151 110 146 66 Z" fill={P.chaquetaSombra} />
      <path d="M89 188 L161 188 L160 200 L90 200 Z" fill={P.chaquetaSombra} {...contorno} />
      <path d="M94 150 L112 150" stroke={P.chaquetaSombra} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M121 76 L123 198" stroke={P.tinta} strokeWidth="1.6" opacity="0.55" />
      {/* Cinta cruzada con textil */}
      <path d="M140 62 L157 69 L101 200 L84 193 Z" fill={`url(#${textil})`} {...contorno} />
      <path d="M143 66 L88 194 M154 70 L99 198" stroke={P.textilSol} strokeWidth="1.4" opacity="0.9" />
      {/* Casa de Fixer en el pecho */}
      <g stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M100 113 L111 103 L121 112" />
      </g>
      <rect x="107.5" y="108" width="3.2" height="3.2" rx="0.6" fill="#FFFFFF" />
      <rect x="111.4" y="108" width="3.2" height="3.2" rx="0.6" fill="#FFFFFF" />
      <rect x="107.5" y="111.8" width="3.2" height="3.2" rx="0.6" fill="#FFFFFF" />
      <rect x="111.4" y="111.8" width="3.2" height="3.2" rx="0.6" fill="#FFFFFF" />
      <path d="M118 101 Q118 104 121 104 Q118 104 118 107 Q118 104 115 104 Q118 104 118 101 Z" fill={P.guante} />

      {/* Cuello y cuello de la chaqueta */}
      <path d="M110 48 L130 48 L132 66 L110 66 Z" fill={P.pielSombra} {...contorno} />
      <path d="M104 64 L118 82 L121 66 Z" fill={P.chaquetaLuz} {...contorno} />
      <path d="M136 63 L124 82 L121 66 Z" fill={P.chaquetaLuz} {...contorno} />

      {/* Cabeza */}
      <g {...pieza('netoCabeza')}>
        {/* La cabeza se dibuja un poco más grande alrededor del cuello para dar proporción adulta */}
        <g transform="translate(120 58) scale(1.16) translate(-120 -58)">
        <path d="M138 19 C143 22 144 31 141 39 L137 36 Z" fill={P.pelo} {...contorno} />
        <path
          d="M101 30 C101 18 110 10 121 10 C132 10 140 18 140 30 C140 39 138 46 134 51 C130 55 124 57 118 57 C111 57 106 54 103 49 C101 45 100 40 101 34 Z"
          fill={P.piel}
          {...contorno}
        />
        <path d="M134 30 C138 36 138 44 134 51 C130 55 124 57 118 57 C124 52 130 44 134 30 Z" fill={P.pielSombra} />
        <ellipse cx="114" cy="41" rx="4.5" ry="3" fill={P.pielLuz} opacity="0.75" />
        <path d="M102 30 C100 34 97 38 96 41 C96 43 98 44 101 44 L104 40 Z" fill={P.piel} {...contorno} />
        <path d="M127 22 L140 22 C141 26 141 30 140 33 L136 30 C134 27 131 25 127 24 Z" fill={P.canas} />
        <path d="M133 29 C137 27 140 30 139 35 C138 39 135 40 133 38 Z" fill={P.pielSombra} {...contorno} />
        <path d="M103 25.6 Q107.4 22.8 112.6 25" stroke={P.canasOscuras} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <ellipse cx="107.5" cy="31" rx="1.7" ry="2.1" fill={P.tinta} />
        <path d="M104.5 34.8 Q107.5 35.9 110.5 34.8 M112.6 29.6 L115.4 28.8 M112.6 32.2 L115.4 32.8" stroke={P.pielSombra} strokeWidth="1" strokeLinecap="round" fill="none" />
        <path d="M108 38.5 C106 41.5 106 44 109 46" stroke={P.pielSombra} strokeWidth="1.1" strokeLinecap="round" fill="none" />
        {/* Bigote con canas */}
        <path d="M98.6 46.2 C100.6 42.6 105.6 42 110 43 C113 43.6 115.2 45.2 114.8 48 C112.6 47.4 110.6 48.8 108 48.6 C105 48.4 103 50 100.4 50.6 C98.2 50.8 97.6 48.2 98.6 46.2 Z" fill={P.pelo} {...contorno} strokeWidth={1.5} />
        <path d="M101 46.2 C104 45 108 45 112 46.4" stroke={P.canas} strokeWidth="1.1" strokeLinecap="round" fill="none" />
        <path d="M105 28.6 Q107.6 27.4 110.4 28.8" stroke={P.pielSombra} strokeWidth="1" strokeLinecap="round" fill="none" />
        <path d="M103.5 52.6 Q107.5 54.6 112.2 51.2" stroke="#6B3A26" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        {/* Pañoleta */}
        <path d="M99 27 C98 16 108 7 121 7 C134 7 143 15 143 25 C135 21 127 20 120 20 C112 20 105 22 99 27 Z" fill={P.panoleta} {...contorno} />
        <path d="M101 24 C110 19 132 18 142 22" stroke={P.panoletaSombra} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M147 25 L158 33 L152 38 L145 28 Z" fill={P.panoletaSombra} {...contorno} />
        <path d="M146 27 L151 43 L145 44 L143 29 Z" fill={P.panoletaSombra} {...contorno} />
        <path d="M141 20 C147 19 151 23 148 27 C146 30 142 28 141 25 Z" fill={P.panoleta} {...contorno} />
        <g fill={P.panoletaPunto}>
          <circle cx="110" cy="15" r="1.1" />
          <circle cx="120" cy="11.5" r="1.1" />
          <circle cx="130" cy="13.5" r="1.1" />
          <circle cx="116" cy="17" r="1" />
          <circle cx="126" cy="17" r="1" />
          <circle cx="137" cy="18" r="1" />
        </g>
        </g>
      </g>

      {pose !== 'parado' && barrer}
      {pose !== 'barrer' && parado}
    </g>
  )
}
