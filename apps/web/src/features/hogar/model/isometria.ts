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
  cesped: '#DFE4FB',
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
export const VIEW_H = 240
const MARGEN = 20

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
  izquierda: string
  derecha: string
}

/** Tres caras visibles de un prisma rectangular anclado en (x, y, z). */
export function caja(
  x: number,
  y: number,
  z: number,
  ancho: number,
  fondo: number,
  alto: number,
  escala: number,
): CarasCaja {
  const v = (dx: number, dy: number, dz: number) => iso(x + dx, y + dy, z + dz, escala)
  const arriba = pts(v(0, 0, alto), v(ancho, 0, alto), v(ancho, fondo, alto), v(0, fondo, alto))
  const izquierda = pts(v(0, 0, 0), v(0, fondo, 0), v(0, fondo, alto), v(0, 0, alto))
  /** Cara derecha en pantalla: plano y = fondo (isométrico). */
  const derecha = pts(v(0, fondo, 0), v(ancho, fondo, 0), v(ancho, fondo, alto), v(0, fondo, alto))
  return { arriba, izquierda, derecha }
}

export interface TechoDosAguas {
  faldonClaro: string
  faldonSombra: string
  hastialIzq: string
  hastialDer: string
}

/** Techo a dos aguas con cumbrera paralela al eje X; encaja con la caja base. */
export function prismaTecho(
  x: number,
  y: number,
  z: number,
  ancho: number,
  fondo: number,
  alto: number,
  alturaCumbrera: number,
  escala: number,
): TechoDosAguas {
  const v = (dx: number, dy: number, dz: number) => iso(x + dx, y + dy, z + dz, escala)
  const zBase = alto
  const zCumbre = alto + alturaCumbrera
  const yMitad = fondo / 2

  const faldonClaro = pts(v(0, 0, zBase), v(ancho, 0, zBase), v(ancho, yMitad, zCumbre), v(0, yMitad, zCumbre))
  const faldonSombra = pts(v(0, yMitad, zCumbre), v(ancho, yMitad, zCumbre), v(ancho, fondo, zBase), v(0, fondo, zBase))
  const hastialIzq = pts(v(0, 0, zBase), v(0, yMitad, zCumbre), v(0, fondo, zBase))
  const hastialDer = pts(v(ancho, 0, zBase), v(ancho, fondo, zBase), v(ancho, yMitad, zCumbre))
  return { faldonClaro, faldonSombra, hastialIzq, hastialDer }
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
  tipo: 'destello' | 'pin' | 'arbusto' | 'maceta' | 'casita' | 'perro' | 'base'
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
  const min = 9
  const max = 15
  if (m2 == null || m2 <= 0) return 11
  const t = Math.min(1, Math.max(0, (m2 - 40) / 160))
  return min + t * (max - min)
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
  const hw = ancho / 2
  const hh = alto / 2
  const v = (px: number, py: number, pz: number) => iso(bloque.x + px, bloque.y + py, bloque.z + pz, escala)
  if (cara === 'derecha') {
    return pts(
      v(0, posHorizontal - hw, posVertical - hh),
      v(0, posHorizontal + hw, posVertical - hh),
      v(0, posHorizontal + hw, posVertical + hh),
      v(0, posHorizontal - hw, posVertical + hh),
    )
  }
  return pts(
    v(posHorizontal - hw, bloque.fondo, posVertical - hh),
    v(posHorizontal + hw, bloque.fondo, posVertical - hh),
    v(posHorizontal + hw, bloque.fondo, posVertical + hh),
    v(posHorizontal - hw, bloque.fondo, posVertical + hh),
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

function crearCajas(inmueble: Inmueble, m2: number | null | undefined): CajaPlan[] {
  if (inmueble.tipo === 'apartamento') {
    const pisos = Math.min(7, Math.max(5, inmueble.niveles + 4))
    const altoPiso = 3.6
    return Array.from({ length: pisos }, (_, i) => ({
      x: 0,
      y: 0,
      z: i * altoPiso,
      ancho: 5.5,
      fondo: 4.5,
      alto: altoPiso,
      conTecho: i === pisos - 1,
    }))
  }
  const niveles = Math.min(4, Math.max(1, inmueble.niveles))
  const ancho = anchoPorM2(m2)
  const fondo = ancho * 0.72
  const altoPiso = 4.2
  return Array.from({ length: niveles }, (_, i) => ({
    x: 0,
    y: 0,
    z: i * altoPiso,
    ancho,
    fondo,
    alto: altoPiso,
    conTecho: i === niveles - 1,
  }))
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
  const escala = 11
  const alturaCumbrera = 2.4
  const bloques = crearCajas(inmueble, m2)
  const esApto = inmueble.tipo === 'apartamento'
  const fondo = bloques[0].fondo

  const poligonos: PoligonoPlan[] = []
  const ventanas: VentanaPlan[] = []
  const extras: ExtraPlan[] = []
  let anim = 0

  const pasto = esApto ? 0.45 : 0.38
  const basePts = pts(
    iso(-pasto, -pasto, -0.06, escala),
    iso(bloques[0].ancho + pasto, -pasto, -0.06, escala),
    iso(bloques[0].ancho + pasto, fondo + pasto, -0.06, escala),
    iso(-pasto, fondo + pasto, -0.06, escala),
  )
  extras.push({ tipo: 'base', datos: { points: basePts, fill: H.cesped } })

  bloques.forEach((bloque, idx) => {
    const caras = caja(bloque.x, bloque.y, bloque.z, bloque.ancho, bloque.fondo, bloque.alto, escala)
    const capaBase = idx * 10
    poligonos.push({ points: caras.izquierda, fill: H.paredLuz, trazo: true, capa: capaBase + 1 })
    poligonos.push({ points: caras.derecha, fill: H.paredSombra, trazo: true, capa: capaBase + 2 })

    if (bloque.conTecho && !esApto) {
      const techo = prismaTecho(
        bloque.x,
        bloque.y,
        bloque.z,
        bloque.ancho,
        bloque.fondo,
        bloque.alto,
        alturaCumbrera,
        escala,
      )
      poligonos.push({ points: techo.hastialIzq, fill: H.techoSombra, trazo: true, capa: capaBase + 5 })
      poligonos.push({ points: techo.faldonSombra, fill: H.techoSombra, trazo: true, capa: capaBase + 6 })
      poligonos.push({ points: techo.faldonClaro, fill: H.techoLuz, trazo: true, capa: capaBase + 7 })
      poligonos.push({ points: techo.hastialDer, fill: H.techoLuz, trazo: true, capa: capaBase + 8 })
    } else if (bloque.conTecho && esApto) {
      poligonos.push({ points: caras.arriba, fill: H.paredLuz, trazo: true, capa: capaBase + 9 })
    }
  })

  let puertaPoints = ''
  const puertaFill = H.puerta

  if (esApto) {
    const pisos = bloques.length
    const pisoDestacado = Math.min(pisos - 2, Math.max(1, Math.floor(pisos / 2)))
    const destacado = bloques[pisoDestacado]
    const cols = Math.min(4, Math.max(1, Math.ceil(ventanasHab / 2)))
    const filas = Math.min(2, Math.ceil(ventanasHab / cols))
    const maxEnDest = Math.min(ventanasHab, cols * filas)

    bloques.forEach((bloque, i) => {
      const esDest = i === pisoDestacado
      const nCols = esDest ? cols : 3
      const nFilas = esDest ? filas : 1
      const posY = distribuir(nCols, bloque.fondo, 0.85)
      const posZ = distribuir(nFilas, bloque.alto, 0.75)
      let n = 0
      for (let f = 0; f < nFilas; f++) {
        for (let col = 0; col < nCols; col++) {
          if (esDest && n >= maxEnDest) break
          const ptsV = ventanaEnCara(bloque, escala, 'derecha', posY[col], posZ[f], esDest ? 1.05 : 0.75, esDest ? 1.35 : 0.85)
          ventanas.push({
            id: `v-${i}-${n}`,
            cara: 'derecha',
            cx: bloque.ancho * 0.5,
            cy: posY[col],
            cz: posZ[f],
            ancho: esDest ? 1.05 : 0.75,
            alto: esDest ? 1.35 : 0.85,
            tipo: esDest ? 'apartamento' : 'apartamentoTenue',
            cajaIndex: i,
            indiceAnimacion: anim++,
            points: ptsV,
          })
          n++
        }
      }
    })

    const posBanY = distribuir(Math.min(ventanasBan, 2), destacado.fondo, 0.9)
    const posBanZ = distribuir(Math.min(ventanasBan, 2), destacado.alto, 0.55)
    posBanY.forEach((py, bi) => {
      const pz = posBanZ[bi] ?? destacado.alto / 2
      const ptsV = ventanaEnCara(destacado, escala, 'derecha', py, pz, 0.55, 0.55)
      ventanas.push({
        id: `vb-${bi}`,
        cara: 'derecha',
        cx: destacado.ancho * 0.5,
        cy: py,
        cz: pz,
        ancho: 0.55,
        alto: 0.55,
        tipo: 'apartamento',
        cajaIndex: pisoDestacado,
        indiceAnimacion: anim++,
        points: ptsV,
      })
    })

    const pin = iso(destacado.x + destacado.ancho + 1.1, destacado.y + destacado.fondo / 2, destacado.z + destacado.alto / 2, escala)
    extras.push({ tipo: 'pin', datos: { cx: pin[0], cy: pin[1] } })

    const b0 = bloques[0]
    puertaPoints = ventanaEnCara(b0, escala, 'derecha', b0.fondo * 0.55, b0.alto * 0.42, 1.4, 2.3)
  } else {
    const niveles = bloques.length
    const porNivel = Math.max(1, Math.ceil(ventanasHab / niveles))
    let asignadas = 0

    bloques.forEach((bloque, idx) => {
      const n = Math.min(porNivel, ventanasHab - asignadas)
      if (n <= 0) return
      asignadas += n
      const posY = distribuir(n, bloque.fondo, 1.1)
      posY.forEach((py, vi) => {
        const pz = bloque.alto * 0.55
        const ptsV = ventanaEnCara(bloque, escala, 'derecha', py, pz, 1.15, 1.45)
        ventanas.push({
          id: `vh-${idx}-${vi}`,
          cara: 'derecha',
          cx: bloque.ancho * 0.5,
          cy: py,
          cz: pz,
          ancho: 1.15,
          alto: 1.45,
          tipo: 'habitacion',
          cajaIndex: idx,
          indiceAnimacion: anim++,
          points: ptsV,
        })
      })
    })

    const b0 = bloques[0]
    const posBan = distribuir(ventanasBan, b0.ancho, 1.2)
    posBan.forEach((px, bi) => {
      const pz = b0.alto * (0.42 + (bi % 2) * 0.22)
      const centro = ventanaRedondaCentro(b0, escala, px, pz)
      const r = 0.42 * escala
      ventanas.push({
        id: `vb-${bi}`,
        cara: 'izquierda',
        cx: px,
        cy: 0,
        cz: pz,
        ancho: 0.85,
        alto: 0.85,
        tipo: 'bano',
        cajaIndex: 0,
        indiceAnimacion: anim++,
        points: `${centro[0].toFixed(2)},${centro[1].toFixed(2)} r${r.toFixed(2)}`,
      })
    })

    const bPuerta = bloques[0]
    puertaPoints = ventanaEnCara(bPuerta, escala, 'derecha', bPuerta.fondo * 0.72, bPuerta.alto * 0.48, 1.5, 2.2)
  }

  if (inmueble.mascotas) {
    const b0 = bloques[0]
    const mx = iso(b0.x + b0.ancho + 1.2, b0.y + 0.6, 0.4, escala)
    extras.push({ tipo: 'casita', datos: { cx: mx[0], cy: mx[1] } })
  }

  const plantaPos = iso(bloques[0].x - 0.6, bloques[0].y + fondo + 0.35, 0.2, escala)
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
  const factor = Math.min((VIEW_W - MARGEN * 2) / anchoEscena, (VIEW_H - MARGEN * 2) / altoEscena, 1.2)
  const cx = (bounds.minX + bounds.maxX) / 2
  const cy = (bounds.minY + bounds.maxY) / 2
  const ox = VIEW_W / 2 - cx * factor
  const oy = VIEW_H / 2 - cy * factor + 6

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
    ariaLabel: etiquetaAccesible(inmueble, esApto ? bloques.length : bloques.length),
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

/** Área en unidades de pantalla (shoelace) para pruebas geométricas. */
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
    sombra: plan.poligonos.filter((p) => p.fill === H.paredSombra).length,
  }
}