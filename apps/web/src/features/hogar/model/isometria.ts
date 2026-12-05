import type { Inmueble } from '@fixer/domain'

/** Paleta plana (misma línea que las ilustraciones de la landing). */
export const H = {
  tinta: '#1B1846',
  techoLuz: '#3B33E6',
  techoSombra: '#17155E',
  paredLuz: '#FFFFFF',
  paredMedio: '#F3F2FF',
  paredSombra: '#DCDBF0',
  puerta: '#FF5A47',
  puertaSombra: '#D63C2B',
  vidrio: '#FFF0C7',
  vidrioSol: '#FFB81C',
  anil: '#3B33E6',
  anilSombra: '#2820B0',
  sol: '#FFB81C',
  coral: '#FF5A47',
  cielo: '#EEF1FF',
  cesped: '#EEF1FF',
  planta: '#2E9E6B',
  plantaSombra: '#1F7A50',
  maceta: '#FF5A47',
  perro: '#FFB81C',
  fondo: '#F8F8FF',
} as const

const COS30 = Math.cos(Math.PI / 6)
const SIN30 = Math.sin(Math.PI / 6)

export const TRAZO = {
  stroke: H.tinta,
  strokeWidth: 1.75,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
}

export const VIEW_W = 320
/** Alto de un nivel de casa en unidades del plano. */
export const ALTO_NIVEL_CASA = 15
export const VIEW_H = 240
const MARGEN = 12

export type Punto2D = [number, number]

/** Proyección isométrica: eje X abajo-derecha, Y abajo-izquierda, Z arriba. */
export function iso(x: number, y: number, z: number, escala: number): Punto2D {
  return [(x - y) * COS30 * escala, (x + y) * SIN30 * escala - z * escala]
}

function pts(...puntos: Punto2D[]): string {
  return puntos.map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`).join(' ')
}

export interface CarasCaja {
  arriba: string
  /** Frente visible (plano y = D). */
  muroFrente: string
  /** Muro lateral derecho (plano x = W). */
  muroDerecho: string
}

/** Caras visibles de una caja desde el origen con ancho W, fondo D y alto H. */
export function caja(ancho: number, fondo: number, alto: number, escala: number, ox = 0, oy = 0, oz = 0): CarasCaja {
  const W = ancho
  const D = fondo
  const H = alto
  const v = (x: number, y: number, z: number) => iso(ox + x, oy + y, oz + z, escala)
  const muroDerecho = pts(v(W, 0, 0), v(W, D, 0), v(W, D, H), v(W, 0, H))
  const muroFrente = pts(v(0, D, 0), v(W, D, 0), v(W, D, H), v(0, D, H))
  const arriba = pts(v(0, 0, H), v(W, 0, H), v(W, D, H), v(0, D, H))
  return { arriba, muroFrente, muroDerecho }
}

export interface TechoDosAguas {
  faldonTrasero: string
  hastial: string
  faldonDelantero: string
}

/** Techo a dos aguas, cumbrera paralela a X en y = D/2, z = H + R. */
export function prismaTecho(
  ancho: number,
  fondo: number,
  alto: number,
  alturaCumbrera: number,
  escala: number,
  ox = 0,
  oy = 0,
  oz = 0,
): TechoDosAguas {
  const W = ancho
  const D = fondo
  const H = alto
  const R = alturaCumbrera
  const yCum = D / 2
  const margen = Math.max(W, D) * 0.04
  const v = (x: number, y: number, z: number) => iso(ox + x, oy + y, oz + z, escala)

  const faldonTrasero = pts(
    v(-margen, 0, H),
    v(W + margen, 0, H),
    v(W + margen, yCum, H + R),
    v(-margen, yCum, H + R),
  )
  const hastial = pts(v(W, 0, H), v(W, D, H), v(W, yCum, H + R))
  const faldonDelantero = pts(
    v(-margen, D, H),
    v(W + margen, D, H),
    v(W + margen, yCum, H + R),
    v(-margen, yCum, H + R),
  )
  return { faldonTrasero, hastial, faldonDelantero }
}

/** Reparte n marcas a lo largo de un segmento [0, largo], respetando márgenes. */
export function distribuir(n: number, largo: number, margen: number): number[] {
  if (n <= 0) return []
  if (n === 1) return [largo / 2]
  const espacio = largo - margen * 2
  const paso = espacio / (n - 1)
  return Array.from({ length: n }, (_, i) => margen + i * paso)
}

export type Cara = 'derecha' | 'izquierda'

export interface PoligonoPlan {
  points: string
  fill: string
  trazo?: boolean
  capa: number
  opacidad?: number
}

export interface VentanaPlan {
  id: string
  cara: Cara
  cx: number
  cy: number
  cz: number
  ancho: number
  alto: number
  tipo: 'habitacion' | 'bano' | 'apartamento' | 'apartamentoTenue'
  cajaIndex: number
  indiceAnimacion: number
  points: string
}

export interface PuertaPlan {
  points: string
  fill: string
}

export interface ExtraPlan {
  tipo: 'destello' | 'pin' | 'arbusto' | 'maceta' | 'casita' | 'perro' | 'base' | 'sombra'
  datos: Record<string, number | string>
}

export interface CajaPlan {
  x: number
  y: number
  z: number
  ancho: number
  fondo: number
  alto: number
  conTecho: boolean
}

export interface PlanHogar {
  escala: number
  viewW: number
  viewH: number
  poligonos: PoligonoPlan[]
  ventanas: VentanaPlan[]
  puerta: PuertaPlan | null
  extras: ExtraPlan[]
  ariaLabel: string
}

export function anchoPorM2(m2: number | null | undefined): number {
  if (m2 == null || m2 <= 0) return 82
  const t = Math.min(1, Math.max(0, (m2 - 40) / 160))
  return 60 + t * 50
}

function etiquetaAccesible(inmueble: Inmueble, nivelesVisuales: number): string {
  const tipo = inmueble.tipo === 'apartamento' ? 'Apartamento' : `Casa de ${nivelesVisuales} nivel${nivelesVisuales > 1 ? 'es' : ''}`
  const mascota = inmueble.mascotas ? ', con mascota' : ''
  return `${tipo}, ${inmueble.habitaciones} habitaciones, ${inmueble.banos} baños${mascota}`
}

export function ventanaEnCara(
  bloque: CajaPlan,
  escala: number,
  cara: Cara,
  posHorizontal: number,
  posVertical: number,
  ancho: number,
  alto: number,
): string {
  const W = bloque.ancho
  const D = bloque.fondo
  const hw = ancho / 2
  const hh = alto / 2
  const v = (px: number, py: number, pz: number) => iso(bloque.x + px, bloque.y + py, bloque.z + pz, escala)
  if (cara === 'derecha') {
    return pts(
      v(W, posHorizontal - hw, posVertical - hh),
      v(W, posHorizontal + hw, posVertical - hh),
      v(W, posHorizontal + hw, posVertical + hh),
      v(W, posHorizontal - hw, posVertical + hh),
    )
  }
  return pts(
    v(posHorizontal - hw, D, posVertical - hh),
    v(posHorizontal + hw, D, posVertical - hh),
    v(posHorizontal + hw, D, posVertical + hh),
    v(posHorizontal - hw, D, posVertical + hh),
  )
}

export function ventanaRedondaCentro(
  bloque: CajaPlan,
  escala: number,
  posHorizontal: number,
  posVertical: number,
): Punto2D {
  return iso(bloque.x + posHorizontal, bloque.y + bloque.fondo, bloque.z + posVertical, escala)
}

function parseBounds(pointStr: string): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const par of pointStr.split(' ')) {
    const [sx, sy] = par.split(',').map(Number)
    minX = Math.min(minX, sx)
    minY = Math.min(minY, sy)
    maxX = Math.max(maxX, sx)
    maxY = Math.max(maxY, sy)
  }
  return { minX, minY, maxX, maxY }
}

function mergeBounds(
  a: { minX: number; minY: number; maxX: number; maxY: number },
  b: { minX: number; minY: number; maxX: number; maxY: number },
) {
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY),
  }
}

function transformarPuntos(points: string, factor: number, ox: number, oy: number): string {
  return points
    .split(' ')
    .map((par) => {
      const [px, py] = par.split(',').map(Number)
      return `${(px * factor + ox).toFixed(2)},${(py * factor + oy).toFixed(2)}`
    })
    .join(' ')
}

/** Descripción declarativa del hogar para pintar en SVG. */
export function planHogar(inmueble: Inmueble, m2?: number | null): PlanHogar {
  const ventanasHab = Math.min(8, Math.max(1, inmueble.habitaciones))
  const ventanasBan = Math.min(6, Math.max(0, inmueble.banos))
  const escala = 1.35
  const alturaCumbrera = 13
  const poligonos: PoligonoPlan[] = []
  const ventanas: VentanaPlan[] = []
  const extras: ExtraPlan[] = []
  let anim = 0
  const esApto = inmueble.tipo === 'apartamento'

  let W: number
  let D: number
  let altoTotal: number
  let niveles: number

  if (esApto) {
    niveles = 6
    W = 42
    D = W * 0.7
    altoTotal = niveles * 5.5
  } else {
    niveles = Math.min(4, Math.max(1, inmueble.niveles))
    W = anchoPorM2(m2)
    D = W * 0.7
    altoTotal = niveles * ALTO_NIVEL_CASA
  }

  const bloque: CajaPlan = { x: 0, y: 0, z: 0, ancho: W, fondo: D, alto: altoTotal, conTecho: !esApto }

  const m = Math.max(W, D) * 0.12
  const basePts = pts(
    iso(-m, -m, 0, escala),
    iso(W + m, -m, 0, escala),
    iso(W + m, D + m, 0, escala),
    iso(-m, D + m, 0, escala),
  )
  extras.push({ tipo: 'base', datos: { points: basePts, fill: H.cesped } })

  const sombraPts = pts(
    iso(W * 0.15, D * 0.08, 0.02, escala),
    iso(W * 0.95, D * 0.08, 0.02, escala),
    iso(W * 0.9, D * 0.85, 0.02, escala),
    iso(W * 0.1, D * 0.85, 0.02, escala),
  )
  extras.push({ tipo: 'sombra', datos: { points: sombraPts, fill: H.paredSombra, opacidad: '0.35' } })

  const caras = caja(W, D, altoTotal, escala)
  poligonos.push({ points: caras.muroDerecho, fill: H.paredSombra, trazo: true, capa: 2 })
  poligonos.push({ points: caras.muroFrente, fill: H.paredLuz, trazo: true, capa: 3 })

  let puertaPoints = ''
  const puertaFill = H.puerta

  if (esApto) {
    const pisoDestacado = Math.min(niveles - 2, Math.max(1, Math.floor(niveles / 2)))
    const altoPiso = altoTotal / niveles
    const cols = Math.min(3, Math.max(1, Math.ceil(ventanasHab / niveles)))
    for (let piso = 0; piso < niveles; piso++) {
      const esDest = piso === pisoDestacado
      const posY = distribuir(cols, D, D * 0.1)
      const posZ = piso * altoPiso + altoPiso * 0.52
      posY.forEach((py, col) => {
        const ptsV = ventanaEnCara(bloque, escala, 'derecha', py, posZ, esDest ? 2.8 : 2.2, esDest ? 2.4 : 1.8)
        ventanas.push({
          id: `vd-${piso}-${col}`,
          cara: 'derecha',
          cx: W,
          cy: py,
          cz: posZ,
          ancho: esDest ? 2.8 : 2.2,
          alto: esDest ? 2.4 : 1.8,
          tipo: esDest ? 'apartamento' : 'apartamentoTenue',
          cajaIndex: 0,
          indiceAnimacion: anim++,
          points: ptsV,
        })
        const ptsF = ventanaEnCara(bloque, escala, 'izquierda', W * (0.25 + col * 0.25), posZ, esDest ? 2.4 : 1.8, esDest ? 2 : 1.5)
        ventanas.push({
          id: `vi-${piso}-${col}`,
          cara: 'izquierda',
          cx: W * (0.25 + col * 0.25),
          cy: D,
          cz: posZ,
          ancho: 2,
          alto: 1.8,
          tipo: esDest ? 'apartamentoTenue' : 'apartamentoTenue',
          cajaIndex: 0,
          indiceAnimacion: anim++,
          points: ptsF,
        })
      })
    }
    poligonos.push({ points: caras.arriba, fill: '#E6E5FF', trazo: true, capa: 8 })

    const pin = iso(W + 6, D / 2, altoTotal / 2, escala)
    extras.push({ tipo: 'pin', datos: { cx: pin[0], cy: pin[1] } })
    puertaPoints = ventanaEnCara(bloque, escala, 'izquierda', W * 0.28, altoPiso * 0.42, 4, altoPiso * 0.65)
  } else {
    const altoNivel = altoTotal / niveles
    const porNivel = Math.max(1, Math.ceil(ventanasHab / niveles))
    let asignadas = 0
    for (let nivel = 0; nivel < niveles; nivel++) {
      const n = Math.min(porNivel, ventanasHab - asignadas)
      if (n <= 0) break
      asignadas += n
      const posY = distribuir(n, D, D * 0.1)
      const pz = altoNivel * (nivel + 0.52)
      posY.forEach((py, vi) => {
        const ptsV = ventanaEnCara(bloque, escala, 'derecha', py, pz, 5.5, altoNivel * 0.4)
        ventanas.push({
          id: `vh-${nivel}-${vi}`,
          cara: 'derecha',
          cx: W,
          cy: py,
          cz: pz,
          ancho: 5.5,
          alto: altoNivel * 0.4,
          tipo: 'habitacion',
          cajaIndex: 0,
          indiceAnimacion: anim++,
          points: ptsV,
        })
      })
    }

    const posBanX = distribuir(ventanasBan, W, W * 0.1)
    posBanX.forEach((px, bi) => {
      const pz = altoNivel * (0.42 + (bi % 2) * 0.12)
      const centro = ventanaRedondaCentro(bloque, escala, px, pz)
      const r = altoNivel * 0.1 * escala
      ventanas.push({
        id: `vb-${bi}`,
        cara: 'izquierda',
        cx: px,
        cy: D,
        cz: pz,
        ancho: altoNivel * 0.2,
        alto: altoNivel * 0.2,
        tipo: 'bano',
        cajaIndex: 0,
        indiceAnimacion: anim++,
        points: `${centro[0].toFixed(2)},${centro[1].toFixed(2)} r${r.toFixed(2)}`,
      })
    })

    puertaPoints = ventanaEnCara(bloque, escala, 'izquierda', W * 0.62, altoNivel * 0.36, 7, altoNivel * 0.66)

    const techo = prismaTecho(W, D, altoTotal, alturaCumbrera, escala)
    poligonos.push({ points: techo.faldonTrasero, fill: H.techoSombra, trazo: true, capa: 20 })
    poligonos.push({ points: techo.hastial, fill: H.paredSombra, trazo: true, capa: 21 })
    poligonos.push({ points: techo.faldonDelantero, fill: H.techoLuz, trazo: true, capa: 22 })
  }

  for (const v of ventanas) {
    if (v.cz > altoTotal + 0.5) v.cz = Math.min(v.cz, altoTotal * 0.95)
  }

  if (inmueble.mascotas) {
    const mx = iso(W + 5, D * 0.25, 0.8, escala)
    extras.push({ tipo: 'casita', datos: { cx: mx[0], cy: mx[1] } })
  }

  const plantaPos = iso(-3, D + 2, 0.5, escala)
  extras.push({ tipo: 'arbusto', datos: { cx: plantaPos[0], cy: plantaPos[1] } })

  poligonos.sort((a, b) => a.capa - b.capa)

  let bounds = parseBounds(basePts)
  for (const p of poligonos) bounds = mergeBounds(bounds, parseBounds(p.points))
  for (const v of ventanas) {
    if (v.tipo === 'bano') {
      const [cx, cy] = v.points.split(' r')[0].split(',').map(Number)
      const r = Number(v.points.split(' r')[1] || 5)
      bounds = mergeBounds(bounds, { minX: cx - r, minY: cy - r, maxX: cx + r, maxY: cy + r })
    } else {
      bounds = mergeBounds(bounds, parseBounds(v.points))
    }
  }
  if (puertaPoints) bounds = mergeBounds(bounds, parseBounds(puertaPoints))

  const anchoEscena = bounds.maxX - bounds.minX
  const altoEscena = bounds.maxY - bounds.minY
  const factor = Math.min((VIEW_W - MARGEN * 2) / anchoEscena, (VIEW_H - MARGEN * 2) / altoEscena, 1.25)
  const cx = (bounds.minX + bounds.maxX) / 2
  const cy = (bounds.minY + bounds.maxY) / 2
  const ox = VIEW_W / 2 - cx * factor
  const oy = VIEW_H / 2 - cy * factor + 4

  const transform = (points: string) => transformarPuntos(points, factor, ox, oy)

  const destX = VIEW_W * 0.82
  const destY = VIEW_H * 0.14
  extras.push({ tipo: 'destello', datos: { cx: destX, cy: destY, r: 7, fill: H.coral } })
  extras.push({ tipo: 'destello', datos: { cx: destX + 16, cy: destY + 10, r: 5, fill: H.sol } })

  return {
    escala: escala * factor,
    viewW: VIEW_W,
    viewH: VIEW_H,
    poligonos: poligonos.map((p) => ({ ...p, points: transform(p.points) })),
    ventanas: ventanas.map((v) => {
      if (v.tipo === 'bano') {
        const [px, py] = v.points.split(' r')[0].split(',').map(Number)
        const r = Number(v.points.split(' r')[1])
        return {
          ...v,
          points: `${(px * factor + ox).toFixed(2)},${(py * factor + oy).toFixed(2)} r${(r * factor).toFixed(2)}`,
        }
      }
      return { ...v, points: transform(v.points) }
    }),
    puerta: puertaPoints ? { points: transform(puertaPoints), fill: puertaFill } : null,
    extras: extras.map((e) => {
      if (e.tipo === 'base' && typeof e.datos.points === 'string') {
        return { ...e, datos: { ...e.datos, points: transform(e.datos.points as string) } }
      }
      if (e.tipo === 'sombra' && typeof e.datos.points === 'string') {
        return { ...e, datos: { ...e.datos, points: transform(e.datos.points as string) } }
      }
      if (typeof e.datos.cx === 'number' && e.tipo !== 'destello') {
        return {
          ...e,
          datos: {
            ...e.datos,
            cx: (e.datos.cx as number) * factor + ox,
            cy: (e.datos.cy as number) * factor + oy,
          },
        }
      }
      return e
    }),
    ariaLabel: etiquetaAccesible(inmueble, esApto ? niveles : niveles),
  }
}

export function contarVentanasPlan(plan: PlanHogar): {
  habitacion: number
  bano: number
  apartamentoDestacado: number
} {
  return {
    habitacion: plan.ventanas.filter((v) => v.tipo === 'habitacion').length,
    bano: plan.ventanas.filter((v) => v.tipo === 'bano').length,
    apartamentoDestacado: plan.ventanas.filter((v) => v.tipo === 'apartamento').length,
  }
}

export function destello4p(cx: number, cy: number, r: number): string {
  return `M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`
}

export function areaPoligono2d(points: string): number {
  const coords = points
    .split(' ')
    .filter(Boolean)
    .map((par) => par.split(',').map(Number) as Punto2D)
  if (coords.length < 3) return 0
  let sum = 0
  for (let i = 0; i < coords.length; i++) {
    const [x1, y1] = coords[i]
    const [x2, y2] = coords[(i + 1) % coords.length]
    sum += x1 * y2 - x2 * y1
  }
  return Math.abs(sum) / 2
}

export function contarCarasPared(plan: PlanHogar): { luz: number; sombra: number } {
  return {
    luz: plan.poligonos.filter((p) => p.fill === H.paredLuz).length,
    sombra: plan.poligonos.filter((p) => p.fill === H.paredSombra && p.trazo).length,
  }
}

/** Muro derecho (plano x = W): todos los vértices proyectados tienen x2D mayor que el centro del viewBox. */
export function muroDerechoAlEste(points: string, centroX: number): boolean {
  return points
    .split(' ')
    .filter(Boolean)
  .every((par) => Number(par.split(',')[0]) > centroX)
}

export function cumbreraArribaDeMuros(poligonos: PoligonoPlan[]): boolean {
  const mur = poligonos.filter((p) => p.fill === H.paredLuz || p.fill === H.paredSombra)
  const maxYMur = Math.max(...mur.flatMap((p) => p.points.split(' ').map((par) => Number(par.split(',')[1]))))
  const techo = poligonos.find((p) => p.fill === H.techoLuz)
  if (!techo) return true
  const minYTecho = Math.min(...techo.points.split(' ').map((par) => Number(par.split(',')[1])))
  return minYTecho < maxYMur + 1
}