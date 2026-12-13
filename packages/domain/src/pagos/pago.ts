import type { Centavos } from '../util/dinero'

/**
 * Pago de un servicio. Solo con tarjeta, por el enlace de pago oficial: el equipo lo crea en la
 * pasarela (o en el portal del banco), lo pega aquí y marca el pago con su referencia. Las
 * personas que hacen el servicio nunca cobran. La reserva queda confirmada al pagar.
 */

export const ESTADOS_PAGO = ['pendiente', 'enlace_enviado', 'pagado', 'reembolsado_parcial', 'reembolsado'] as const
export type EstadoPago = (typeof ESTADOS_PAGO)[number]

export interface EnlacePago {
  url: string
  /** Quién lo emitió: 'manual' mientras el equipo lo pega a mano. */
  proveedor: string
  referencia: string
  creadoEn: string
  venceEn: string | null
}

export interface Reembolso {
  montoCentavos: Centavos
  motivo: string
  en: string
  /** Referencia del reembolso en la pasarela o el banco. */
  referencia: string
  /** A la tarjeta, o como crédito para una reserva futura. */
  destino: 'tarjeta' | 'credito'
}

export interface Pago {
  estado: EstadoPago
  enlace: EnlacePago | null
  pagadoEn: string | null
  /** Lo que se cobra con tarjeta (el total menos el crédito aplicado). */
  montoCentavos: Centavos
  /** Saldo a favor del cliente que cubrió parte (o todo) del total. */
  creditoAplicadoCentavos: Centavos
  referenciaPasarela: string | null
  reembolsos: Reembolso[]
}

export function pagoNuevo(totalCentavos: Centavos): Pago {
  return {
    estado: 'pendiente',
    enlace: null,
    pagadoEn: null,
    montoCentavos: totalCentavos,
    creditoAplicadoCentavos: 0,
    referenciaPasarela: null,
    reembolsos: [],
  }
}

/** ¿Ya se pagó (aunque después haya habido un reembolso parcial)? */
export function estaPagado(p: Pago | null | undefined): boolean {
  return p != null && (p.estado === 'pagado' || p.estado === 'reembolsado_parcial')
}

/** Valor total que pagó el cliente: tarjeta más crédito aplicado. */
export function totalPagado(p: Pago | null | undefined): Centavos {
  return estaPagado(p) || p?.estado === 'reembolsado' ? p!.montoCentavos + p!.creditoAplicadoCentavos : 0
}

export function totalReembolsado(p: Pago | null | undefined): Centavos {
  return (p?.reembolsos ?? []).reduce((s, r) => s + r.montoCentavos, 0)
}

/** Lo que todavía se puede reembolsar. */
export function reembolsable(p: Pago | null | undefined): Centavos {
  return Math.max(0, totalPagado(p) - totalReembolsado(p))
}

/** Estado del pago después de registrar reembolsos. */
export function estadoTrasReembolso(p: Pago): EstadoPago {
  const quedan = totalPagado(p) - totalReembolsado(p)
  if (quedan <= 0) return 'reembolsado'
  return totalReembolsado(p) > 0 ? 'reembolsado_parcial' : 'pagado'
}

/** Solo se aceptan enlaces https de un dominio (nunca esquemas raros ni credenciales en la URL). */
export function enlaceDePagoValido(url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && u.hostname.includes('.') && u.username === '' && u.password === ''
  } catch {
    return false
  }
}
