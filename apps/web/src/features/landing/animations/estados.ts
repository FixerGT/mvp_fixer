import type { CSSProperties } from 'react'

/**
 * Estados de la escena de Don Neto: una sola fuente de verdad para
 * (a) la animación con GSAP (scrub de un estado al siguiente) y
 * (b) los fotogramas estáticos de `prefers-reduced-motion`.
 *
 * Estado 0 = sala en calma (solo animación). Estados 1 a 6 = los seis momentos de la historia.
 * Cada pieza es un grupo SVG marcado con `data-pieza`. Nunca lleva atributo `transform`
 * (el posicionamiento fijo va en un grupo padre), así GSAP y CSS componen igual.
 */
export interface Transformacion {
  x?: number
  y?: number
  rotation?: number
  scale?: number
  scaleX?: number
  opacity?: number
}

interface DefPieza {
  /** transform-origin relativo a la caja del grupo (igual en GSAP y en CSS fill-box). */
  origen: string
  /** 7 estados: índice 0 (calma) a 6 (final). `null` repite el anterior. */
  estados: (Transformacion | null)[]
  /** Curva de GSAP para entrar a sus estados (por defecto, `power2.inOut`: arranca y frena suave). */
  curva?: string
  /** Curva para un estado en particular (p. ej. caer con gravedad y volver a la mesa asentándose). */
  curvas?: Partial<Record<number, string>>
  /** Por estado: [retraso, duración] dentro de su tramo del timeline (por defecto [0, 1]). */
  tiempos?: Partial<Record<number, [number, number]>>
}

const oculto: Transformacion = { opacity: 0 }
const visible: Transformacion = { opacity: 1 }

export const PIEZAS = {
  /** La taza: arriba de la mesa, cae al piso y vuelve a la mesa. */
  taza: {
    origen: '50% 100%',
    // Cae con gravedad (acelera) y vuelve a la mesa frenando, con un asentamiento corto.
    curva: 'power2.in',
    curvas: { 6: 'back.out(1.3)' },
    estados: [{}, { x: 62, y: 178, rotation: 98 }, null, null, null, null, { x: 0, y: 0, rotation: 0 }],
    tiempos: { 1: [0, 0.7], 6: [0, 0.7] },
  },
  vapor: { origen: '50% 100%', estados: [visible, oculto, null, null, null, null, null] },
  cafeTaza: { origen: '50% 50%', estados: [visible, oculto, null, null, null, null, null] },
  mancha: {
    origen: '20% 40%',
    curva: 'power3.out',
    estados: [{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }, null, null, null, { scale: 0.45 }, { scale: 0.05, opacity: 0 }],
    // La mancha se extiende justo cuando la taza toca el piso.
    tiempos: { 1: [0.6, 0.6], 5: [0.6, 0.7], 6: [0, 0.6] },
  },
  gotas: {
    origen: '30% 60%',
    curva: 'back.out(1.5)',
    tiempos: { 1: [0.6, 0.45] },
    estados: [{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }, null, null, { scale: 0.6, opacity: 0 }, null, null],
  },
  /** Brazo de la persona: en el regazo, sorpresa, y con el teléfono. */
  brazoCliente: {
    origen: '50% 50%',
    estados: [{}, { rotation: -78 }, { rotation: -52 }, null, { rotation: 0 }, null, { rotation: -52 }],
  },
  telefonoMano: { origen: '50% 50%', estados: [oculto, null, visible, null, oculto, null, visible] },
  cabezaCliente: {
    origen: '50% 100%',
    estados: [{}, { rotation: -8, y: -4 }, { rotation: 7 }, null, { rotation: 0, y: 0 }, null, { rotation: 6 }],
  },
  /** Burbuja del teléfono: se revela con una máscara circular desde la mano. */
  burbuja: {
    origen: '90% 100%',
    estados: [{ scale: 0.92 }, null, { scale: 1 }, null, { scale: 0.92 }, null, { scale: 1 }],
  },
  pantallaPedir: { origen: '50% 50%', estados: [visible, null, null, oculto, null, null, null] },
  pantallaPrecio: { origen: '50% 50%', estados: [oculto, null, null, visible, oculto, null, null] },
  pantallaEstrellas: { origen: '50% 50%', estados: [oculto, null, null, null, null, null, visible] },
  /** Reloj: comprime el tiempo hasta el turno elegido. */
  reloj: {
    origen: '50% 50%',
    curva: 'back.out(1.6)',
    estados: [{ scale: 0, opacity: 0 }, null, null, null, { scale: 1, opacity: 1 }, { scale: 0, opacity: 0 }, null],
  },
  minutero: { origen: '50% 100%', curva: 'power1.inOut', estados: [{}, null, null, null, { rotation: 1440 }, null, null] },
  horario: { origen: '50% 100%', curva: 'power1.inOut', estados: [{ rotation: 270 }, null, null, null, { rotation: 600 }, null, null] },
  puerta: { origen: '100% 50%', estados: [{}, null, null, null, { scaleX: 0.18 }, { scaleX: 1 }, null] },
  /** Don Neto completo: fuera, en la puerta, barriendo y despidiéndose. */
  neto: {
    origen: '50% 100%',
    estados: [{ x: 96, opacity: 0 }, null, null, null, { x: 44, opacity: 1 }, { x: -24 }, { x: 22 }],
  },
  netoBarrer: { origen: '50% 50%', estados: [oculto, null, null, null, null, visible, oculto] },
  netoParado: { origen: '50% 50%', estados: [visible, null, null, null, null, oculto, visible] },
  netoCabeza: { origen: '50% 100%', estados: [{}, null, null, null, { rotation: -3 }, { rotation: 6 }, { rotation: -4 }] },
  brillos: {
    origen: '50% 50%',
    curva: 'back.out(1.8)',
    estados: [{ scale: 0, opacity: 0 }, null, null, null, null, null, { scale: 1, opacity: 1 }],
  },
  estrellas: { origen: '0% 50%', estados: [{ scaleX: 0 }, null, null, null, null, null, { scaleX: 1 }] },
} satisfies Record<string, DefPieza>

/**
 * Máscara circular de la burbuja del teléfono: crece desde la mano.
 * Se anima con `scale` (transform) y no con el radio, para no recalcular la geometría.
 */
export const MASCARA_BURBUJA = { cx: 305, cy: 400, radio: 470, escalas: [0, 0, 1, 1, 0, 0, 1] } as const

/** Estilo CSS estático de la máscara en un fotograma (para reduced-motion y antes de cargar GSAP). */
export function estiloMascara(indice: number): CSSProperties {
  return {
    transformBox: 'view-box',
    transformOrigin: `${MASCARA_BURBUJA.cx}px ${MASCARA_BURBUJA.cy}px`,
    transform: `scale(${MASCARA_BURBUJA.escalas[indice] ?? 1})`,
  }
}

export type Pieza = keyof typeof PIEZAS
export const NOMBRES_PIEZAS = Object.keys(PIEZAS) as Pieza[]
export const TOTAL_ESTADOS = 7

/** Estado resuelto de una pieza (los `null` heredan el anterior). */
export function estadoDe(pieza: Pieza, indice: number): Required<Transformacion> {
  const lista = PIEZAS[pieza].estados as (Transformacion | null)[]
  let acumulado: Transformacion = {}
  for (let i = 0; i <= indice; i++) {
    const e = lista[i]
    if (e) acumulado = { ...acumulado, ...e }
  }
  return {
    x: acumulado.x ?? 0,
    y: acumulado.y ?? 0,
    rotation: acumulado.rotation ?? 0,
    scale: acumulado.scale ?? 1,
    scaleX: acumulado.scaleX ?? 1,
    opacity: acumulado.opacity ?? 1,
  }
}

/** Cambia algo entre el estado `i - 1` y el `i`. */
export function cambia(pieza: Pieza, i: number): boolean {
  const a = estadoDe(pieza, i - 1)
  const b = estadoDe(pieza, i)
  return (Object.keys(a) as (keyof typeof a)[]).some((k) => a[k] !== b[k])
}

/** Estilo CSS estático de una pieza en un fotograma (para reduced-motion y antes de cargar GSAP). */
export function estiloPieza(pieza: Pieza, indice: number): CSSProperties {
  const e = estadoDe(pieza, indice)
  return {
    transformBox: 'fill-box',
    transformOrigin: PIEZAS[pieza].origen,
    transform: `translate(${e.x}px, ${e.y}px) rotate(${e.rotation % 360}deg) scale(${e.scale * e.scaleX}, ${e.scale})`,
    opacity: e.opacity,
  }
}

export type EstiloDe = (pieza: Pieza) => CSSProperties | undefined
