import { sumarDiasHabiles, sumarHorasHabiles } from '../util/dias-habiles'
import { sumarDias, sumarHoras } from '../util/tiempo'

/**
 * Plazos de la garantía y de las quejas. Los días hábiles son de lunes a viernes sin feriados;
 * las horas hábiles son de atención (lunes a sábado, 8:00 a 17:00). Hora de Guatemala.
 */

const DESFASE_GT_MS = 6 * 3_600_000

/** 'AAAA-MM-DD' en Guatemala de un instante. */
export function fechaGt(iso: string): string {
  return new Date(Date.parse(iso) - DESFASE_GT_MS).toISOString().slice(0, 10)
}

/** Último instante (23:59:59.999, Guatemala) de una fecha. */
export function finDelDiaGt(fecha: string): string {
  return new Date(Date.parse(`${sumarDias(fecha, 1)}T00:00:00.000Z`) + DESFASE_GT_MS - 1).toISOString()
}

/** Hasta cuándo se confirma la recepción de una queja: el final del día hábil que corresponda. */
export function vencimientoAcuse(creadaEn: string, diasHabiles: number): string {
  return finDelDiaGt(sumarDiasHabiles(fechaGt(creadaEn), diasHabiles))
}

export function vencimientoResolucion(creadaEn: string, diasHabiles: number): string {
  return finDelDiaGt(sumarDiasHabiles(fechaGt(creadaEn), diasHabiles))
}

/** Hasta cuándo el equipo responde un repaso: horas de atención desde que se pidió. */
export function vencimientoRespuestaRepaso(pedidoEn: string, horasHabiles: number): string {
  return sumarHorasHabiles(pedidoEn, horasHabiles)
}

/** El repaso aceptado se hace dentro de estas horas de reloj. */
export function vencimientoRepaso(aceptadoEn: string, horas: number): string {
  return sumarHoras(aceptadoEn, horas)
}

/** Hasta cuándo se puede pedir un repaso o reportar un daño: horas de reloj desde la salida. */
export function ventanaGarantiaHasta(salidaEn: string, horas: number): string {
  return sumarHoras(salidaEn, horas)
}

export type EstadoPlazo = 'a_tiempo' | 'por_vencer' | 'vencido' | 'cumplido'

/** Cómo va un plazo: si ya se cumplió, si ya venció o si está por vencer (margen en horas). */
export function estadoPlazo(venceEn: string, cumplidoEn: string | null, ahora: string, margenHoras = 4): EstadoPlazo {
  if (cumplidoEn != null) return 'cumplido'
  if (ahora > venceEn) return 'vencido'
  return Date.parse(venceEn) - Date.parse(ahora) <= margenHoras * 3_600_000 ? 'por_vencer' : 'a_tiempo'
}
