import type { Centavos } from '../util/dinero'
import { sumarDias } from '../util/tiempo'

/**
 * Saldo a favor del cliente: nace de una cancelación con crédito, de un acceso que no se dio, de
 * una compensación o de una decisión del equipo. Se aplica al pagar una reserva. Algunos vencen.
 */

export type OrigenCredito = 'cancelacion' | 'sin_acceso' | 'compensacion' | 'equipo'

export interface Credito {
  id: string
  clienteId: string
  /** Lo que se dio al crearlo. */
  montoCentavos: Centavos
  saldoCentavos: Centavos
  origen: OrigenCredito
  solicitudOrigenId: string | null
  /** Instante ISO desde el que ya no sirve. null = no vence. */
  venceEn: string | null
  creadoEn: string
}

export function creditoVigente(c: Credito, ahora: string): boolean {
  return c.saldoCentavos > 0 && (c.venceEn == null || ahora < c.venceEn)
}

/** Saldo que el cliente puede usar hoy. */
export function saldoDisponible(creditos: readonly Credito[], clienteId: string, ahora: string): Centavos {
  return creditos
    .filter((c) => c.clienteId === clienteId && creditoVigente(c, ahora))
    .reduce((s, c) => s + c.saldoCentavos, 0)
}

/** Vence a la medianoche (hora de Guatemala) del día número `dias` después de crearlo. */
export function vencimientoDeCredito(creadoEn: string, dias: number): string {
  const fecha = new Date(Date.parse(creadoEn) - 6 * 3_600_000).toISOString().slice(0, 10)
  return `${sumarDias(fecha, dias + 1)}T06:00:00.000Z`
}

export function nuevoCredito(
  datos: {
    id: string
    clienteId: string
    montoCentavos: Centavos
    origen: OrigenCredito
    solicitudOrigenId?: string | null
    diasVigencia?: number | null
  },
  ahora: string,
): Credito {
  if (!Number.isInteger(datos.montoCentavos) || datos.montoCentavos <= 0) throw new Error('El crédito debe ser un monto positivo')
  return {
    id: datos.id,
    clienteId: datos.clienteId,
    montoCentavos: datos.montoCentavos,
    saldoCentavos: datos.montoCentavos,
    origen: datos.origen,
    solicitudOrigenId: datos.solicitudOrigenId ?? null,
    venceEn: datos.diasVigencia == null ? null : vencimientoDeCredito(ahora, datos.diasVigencia),
    creadoEn: ahora,
  }
}

export interface UsoCredito {
  creditoId: string
  centavos: Centavos
}

/**
 * Cómo se gasta un crédito en un cobro de `totalCentavos`: primero lo que vence antes y, al final,
 * lo que no vence. Nunca se aplica más que el total ni más que el saldo; un crédito vencido no cuenta.
 */
export function planAplicarCredito(
  creditos: readonly Credito[],
  clienteId: string,
  totalCentavos: Centavos,
  ahora: string,
): { aplicadoCentavos: Centavos; usos: UsoCredito[]; porCobrarCentavos: Centavos } {
  const orden = creditos
    .filter((c) => c.clienteId === clienteId && creditoVigente(c, ahora))
    .sort((a, b) => (a.venceEn ?? '9999').localeCompare(b.venceEn ?? '9999') || a.creadoEn.localeCompare(b.creadoEn))
  let falta = Math.max(0, totalCentavos)
  const usos: UsoCredito[] = []
  for (const c of orden) {
    if (falta <= 0) break
    const usa = Math.min(c.saldoCentavos, falta)
    usos.push({ creditoId: c.id, centavos: usa })
    falta -= usa
  }
  const aplicado = Math.max(0, totalCentavos) - falta
  return { aplicadoCentavos: aplicado, usos, porCobrarCentavos: falta }
}
