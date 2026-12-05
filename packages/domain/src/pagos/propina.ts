import type { FixoConfig } from '../config/fixo.config'
import type { CodigoError, Resultado } from '../solicitud/maquina'
import type { MetodoPago, Solicitud } from '../solicitud/tipos'
import { formatoQ, type Centavos } from '../util/dinero'

/**
 * Propina opcional al terminar. Se registra para pagársela a la persona que hizo el servicio
 * (`porcentajeParaPersonal`). Con efectivo, el cliente se la da en persona; con transferencia o
 * tarjeta, Fixer la cobra y la paga junto con el servicio.
 */
export interface Propina {
  montoCentavos: Centavos
  metodo: MetodoPago
  /** A quién se le paga. */
  proveedorId: string
  /** Lo que recibe la persona. */
  paraPersonalCentavos: Centavos
  en: string
  /** Cuándo se le pagó a la persona. null mientras está pendiente. */
  pagadaAlPersonalEn: string | null
}

const fallo = (codigo: CodigoError, mensaje: string) => ({ ok: false as const, error: { codigo, mensaje } })

/** ¿Se puede dejar propina en este servicio? Al terminar, con persona y una sola vez. */
export function puedeDarPropina(s: Solicitud): Resultado<true> {
  if (s.estado !== 'cerrada') return fallo('ESTADO_INVALIDO', 'La propina se deja al terminar el servicio.')
  if (!s.proveedorId) return fallo('ESTADO_INVALIDO', 'Este servicio no tiene persona asignada.')
  if (s.propina) return fallo('YA_TIENE_PROPINA', 'Ya dejaste una propina en este servicio.')
  return { ok: true, valor: true }
}

/** Monto entero en centavos dentro del rango y método permitido. */
export function revisarPropina(
  montoCentavos: number,
  metodo: MetodoPago,
  config: FixoConfig,
): Resultado<true> {
  const p = config.politicas.propina
  if (!Number.isInteger(montoCentavos) || montoCentavos < p.minimoCentavos)
    return fallo('PROPINA_INVALIDA', `La propina mínima es ${formatoQ(p.minimoCentavos)}.`)
  if (montoCentavos > p.maximoCentavos)
    return fallo('PROPINA_INVALIDA', `La propina máxima es ${formatoQ(p.maximoCentavos)}.`)
  if (!p.metodos.includes(metodo)) return fallo('METODO_NO_PERMITIDO', 'Esa forma de pago no está disponible para propinas.')
  return { ok: true, valor: true }
}

export function crearPropina(
  s: Solicitud,
  montoCentavos: Centavos,
  metodo: MetodoPago,
  ahora: string,
  config: FixoConfig,
): Propina {
  const pct = Math.min(100, Math.max(0, config.politicas.propina.porcentajeParaPersonal))
  return {
    montoCentavos,
    metodo,
    proveedorId: s.proveedorId ?? '',
    paraPersonalCentavos: Math.round((montoCentavos * pct) / 100),
    en: ahora,
    pagadaAlPersonalEn: null,
  }
}
