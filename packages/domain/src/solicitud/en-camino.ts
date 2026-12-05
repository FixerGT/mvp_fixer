import { z } from 'zod'
import type { FixoConfig } from '../config/fixo.config'
import type { Lector } from '../hogar/privacidad'
import { distanciaEntre, redondear, type Coordenadas } from '../mapa/coordenadas'
import { hoyEnGuatemala } from '../util/tiempo'
import type { Resultado } from './maquina'
import type { Actor, Solicitud } from './tipos'

/**
 * "Voy en camino". La persona asignada avisa que salió hacia la casa; mientras su pantalla está
 * abierta, su teléfono comparte su ubicación hasta que marca "Llegué".
 *
 * Privacidad:
 * - no se guarda recorrido: solo la última ubicación y su hora, y se borra al llegar;
 * - la bitácora solo registra "salió hacia la casa", sin coordenadas;
 * - la ven el cliente dueño, nuestro equipo y la misma persona asignada.
 */

/** Se guarda en la solicitud. No lleva coordenadas. */
export interface EnCamino {
  desde: string
}

/** Última ubicación de quien va en camino. Una sola por solicitud; nunca se acumula. */
export interface PosicionEnCamino extends Coordenadas {
  precisionM: number
  /** Cuándo la recibimos (ISO UTC). */
  en: string
}

export const posicionEnCaminoSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  precisionM: z.number().min(0).max(100_000),
})
export type PosicionEnCaminoInput = z.input<typeof posicionEnCaminoSchema>

/** Lo que ve quien consulta el "en camino". */
export interface EnCaminoVisible {
  desde: string
  /** null mientras su teléfono no ha mandado ninguna ubicación. */
  posicion: PosicionEnCamino | null
  /** ¿La última ubicación es reciente? Si no, no se calcula el tiempo de llegada. */
  vigente: boolean
  /** Distancia en línea recta a la casa. Solo si la casa tiene pin. No revela el pin. */
  distanciaM: number | null
}

type Fallo = Extract<Resultado<never>, { ok: false }>
const fallo = (codigo: 'SIN_PERMISO' | 'ESTADO_INVALIDO' | 'FUERA_DE_FECHA', mensaje: string): Fallo => ({
  ok: false,
  error: { codigo, mensaje },
})
const OK = { ok: true as const, valor: true as const }

/** ¿Va en camino ahora? (asignada, avisó que salió y todavía no llega). */
export function vaEnCamino(s: Pick<Solicitud, 'estado' | 'enCamino'>): boolean {
  return s.estado === 'asignada' && s.enCamino != null
}

function esLaPersonaAsignada(s: Solicitud, actor: Pick<Actor, 'tipo' | 'id'>): boolean {
  return actor.tipo === 'proveedor' && s.proveedorId === actor.id
}

/**
 * Regla de "Voy en camino": la persona asignada, el día del servicio, antes de llegar,
 * una sola vez. `puede()` revisa el estado; esto agrega quién y cuándo.
 */
export function revisarEnCamino(
  s: Solicitud,
  actor: Pick<Actor, 'tipo' | 'id'>,
  ahora: string,
): Resultado<true> {
  if (!esLaPersonaAsignada(s, actor)) return fallo('SIN_PERMISO', 'No eres la persona asignada.')
  if (s.estado !== 'asignada') return fallo('ESTADO_INVALIDO', 'Ya marcaste tu llegada.')
  if (s.enCamino) return fallo('ESTADO_INVALIDO', 'Ya avisaste que vas en camino.')
  if (s.fecha !== hoyEnGuatemala(new Date(ahora))) {
    return fallo('FUERA_DE_FECHA', '"Voy en camino" se marca el día del servicio.')
  }
  return OK
}

/** Para las pantallas: ¿se muestra el botón "Voy en camino"? */
export function enCaminoDisponible(
  s: Solicitud,
  actor: Pick<Actor, 'tipo' | 'id'>,
  ahora: string,
): boolean {
  return revisarEnCamino(s, actor, ahora).ok
}

/** Solo la persona asignada comparte su ubicación, y solo mientras va en camino el día del servicio. */
export function puedeCompartirPosicion(
  s: Solicitud,
  actor: Pick<Actor, 'tipo' | 'id'>,
  ahora: string,
): Resultado<true> {
  if (!esLaPersonaAsignada(s, actor)) return fallo('SIN_PERMISO', 'No eres la persona asignada.')
  if (!vaEnCamino(s)) return fallo('ESTADO_INVALIDO', 'Solo compartes tu ubicación mientras vas en camino.')
  if (s.fecha !== hoyEnGuatemala(new Date(ahora))) {
    return fallo('FUERA_DE_FECHA', 'Solo compartes tu ubicación el día del servicio.')
  }
  return OK
}

/** Ubicación que se guarda: con la hora de recepción y sin decimales de más. */
export function nuevaPosicion(
  input: { lat: number; lng: number; precisionM: number },
  ahora: string,
): PosicionEnCamino {
  return { ...redondear(input), precisionM: Math.round(input.precisionM), en: ahora }
}

/**
 * ¿El teléfono manda esta lectura? Siempre la primera; después, cada `intervaloSeg`
 * o antes si se movió más de `distanciaMinM`.
 */
export function debeEnviarPosicion(
  ultima: (Coordenadas & { enMs: number }) | null,
  nueva: Coordenadas & { enMs: number },
  config: Pick<FixoConfig['enCamino'], 'intervaloSeg' | 'distanciaMinM'>,
): boolean {
  if (!ultima) return true
  if (nueva.enMs - ultima.enMs >= config.intervaloSeg * 1000) return true
  return distanciaEntre(ultima, nueva) > config.distanciaMinM
}

/** ¿Quién puede ver el "en camino" de esta solicitud? */
function puedeVer(s: Solicitud, lector: Lector): boolean {
  if (lector.tipo === 'agente' || lector.tipo === 'admin') return true
  if (lector.tipo === 'cliente') return lector.id === s.clienteId
  return lector.tipo === 'proveedor' && lector.id === s.proveedorId
}

/**
 * Lo que ve cada quien. null si no va en camino o si no le corresponde verlo.
 * `casa` es el pin de la casa (si tiene): solo se usa para la distancia, no se devuelve.
 */
export function vistaEnCamino(
  s: Solicitud,
  posicion: PosicionEnCamino | null,
  lector: Lector,
  ahora: string,
  config: Pick<FixoConfig['enCamino'], 'posicionVigenteMin'>,
  casa: Coordenadas | null = null,
): EnCaminoVisible | null {
  if (!vaEnCamino(s) || !s.enCamino || !puedeVer(s, lector)) return null
  const vigente =
    posicion != null &&
    Date.parse(ahora) - Date.parse(posicion.en) <= config.posicionVigenteMin * 60_000
  return {
    desde: s.enCamino.desde,
    posicion,
    vigente,
    distanciaM: posicion && casa ? Math.round(distanciaEntre(posicion, casa)) : null,
  }
}
