import {
  comprobanteActual,
  cotizacionVigente,
  formatoDiaServicio,
  formatoMomento,
  formatoQ,
  modoDe,
  turno,
  type Solicitud,
} from '@fixer/domain'
import { CON_OFERTAS } from '../content/textos'

/**
 * Qué pasa y qué sigue en cada estado, dicho al cliente en una o dos frases:
 * «Estamos revisando tu solicitud», «Rosa llega mañana entre 08:00 y 12:00».
 * `personal`: nombre de pila de la persona asignada, si hay.
 */
export function queSigue(s: Solicitud, ahora: string, personal: string | null = null): string {
  const quien = personal ?? 'Tu personal'
  const t = turno(s.turno)
  const cuando = `${formatoDiaServicio(s.fecha, ahora)} entre ${t.inicio} y ${t.fin}`
  const c = comprobanteActual(s)

  switch (s.estado) {
    case 'solicitada':
      if (modoDe(s) === 'ofertas' && s.publicacion?.resultado == null) return CON_OFERTAS.solicitada
      return 'Estamos revisando tu solicitud. Te enviamos el precio por aquí y por WhatsApp.'
    case 'cotizada': {
      const cot = cotizacionVigente(s)
      return cot
        ? `Tu precio está listo: ${formatoQ(cot.montoCentavos)}. Acéptalo para agendar.`
        : 'Revisa el precio y acéptalo para agendar.'
    }
    case 'confirmada':
      if (s.metodoPago === 'efectivo') return `Estamos buscando quién te atiende ${cuando}.`
      if (c?.estado === 'en_revision') return 'Recibimos tu comprobante. Lo estamos revisando.'
      if (c?.estado === 'rechazado') return 'No pudimos verificar tu comprobante. Sube otro.'
      if (c?.estado === 'verificado') return `Pago verificado. Estamos buscando quién te atiende ${cuando}.`
      return 'Envía tu comprobante de pago para asignar a tu personal.'
    case 'asignada':
      if (s.enCamino) return `${quien} va en camino.`
      return `${quien} llega ${cuando}.`
    case 'en_curso':
      return `${quien} está en tu casa. Te avisamos cuando termine.`
    case 'finalizada': {
      const hasta = s.verificacion.ventanaHasta
      return hasta
        ? `${quien} terminó. Confirma o cuéntanos si hubo un problema antes de ${formatoMomento(hasta, ahora)}.`
        : `${quien} terminó. Confirma que todo quedó bien.`
    }
    case 'en_disputa':
      return 'Estamos revisando tu reclamo con las fotos y los registros. Te escribimos con una resolución.'
    case 'cerrada':
      return 'Servicio terminado. Tu recibo está listo.'
    case 'cancelada': {
      const cargo = s.cancelacion?.cargo?.cargoCentavos ?? 0
      const quienCancelo = s.cancelacion?.por.tipo === 'cliente' ? 'Cancelaste esta solicitud.' : 'Cancelamos esta solicitud.'
      return cargo > 0 ? `${quienCancelo} Tuvo un cargo de ${formatoQ(cargo)}.` : `${quienCancelo} No tuvo cargo.`
    }
  }
}
