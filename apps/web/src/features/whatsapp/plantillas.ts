import {
  cotizacionVigente,
  formatoFechaServicio,
  formatoQ,
  turno,
  type Estado,
  type Solicitud,
} from '@fixer/domain'

/**
 * Mensajes de WhatsApp prellenados, uno por estado. Cortos, en tú y con el código.
 * El equipo los revisa antes de enviarlos: wa.me solo abre el chat con el texto.
 */
export interface DatosPlantilla {
  /** Origen del sitio, p. ej. "https://fixer.gt", para el enlace de seguimiento. */
  origen: string
  /** Nombre de quien escribe (agente o admin). */
  agente: string
  /** Nombre de la persona asignada, si ya hay. */
  proveedor?: string | null
}

const primerNombre = (n: string) => n.trim().split(/\s+/)[0] ?? n

function cuando(s: Solicitud): string {
  const t = turno(s.turno)
  return `el ${formatoFechaServicio(s.fecha)}, de ${t.inicio} a ${t.fin}`
}

type Plantilla = (
  s: Solicitud,
  d: DatosPlantilla & { enlace: string; monto: string | null },
) => string

const PLANTILLAS: Record<Estado, Plantilla> = {
  solicitada: (s, d) =>
    `Hola ${primerNombre(s.cliente?.nombre ?? 'Cliente')}, te saluda ${primerNombre(d.agente)} de Fixer. ` +
    `Recibimos tu solicitud ${s.codigo} para ${cuando(s)}. ` +
    `En breve te enviamos la cotización. Puedes verla aquí: ${d.enlace}`,
  cotizada: (s, d) =>
    `Hola ${primerNombre(s.cliente?.nombre ?? 'Cliente')}, la cotización de tu solicitud ${s.codigo} es de ${d.monto}. ` +
    `Si estás de acuerdo, acéptala aquí: ${d.enlace} o respóndenos por este chat.`,
  confirmada: (s, d) =>
    `Hola ${primerNombre(s.cliente?.nombre ?? 'Cliente')}, tu servicio ${s.codigo} por ${d.monto} quedó confirmado para ${cuando(s)}. ` +
    `Para reservar tu turno, envíanos el comprobante de la transferencia aquí: ${d.enlace}`,
  asignada: (s, d) =>
    `Hola ${primerNombre(s.cliente?.nombre ?? 'Cliente')}, ${d.proveedor ? `${primerNombre(d.proveedor)} llegará` : 'nuestro equipo llegará'} ` +
    `a tu casa ${cuando(s)} para tu servicio ${s.codigo}. Detalles: ${d.enlace}`,
  en_curso: (s, d) =>
    `Hola ${primerNombre(s.cliente?.nombre ?? 'Cliente')}, tu servicio ${s.codigo} ya empezó. ` +
    `Si necesitas algo, escríbenos por aquí. Seguimiento: ${d.enlace}`,
  finalizada: (s, d) =>
    `Hola ${primerNombre(s.cliente?.nombre ?? 'Cliente')}, terminamos tu servicio ${s.codigo}. ` +
    `¿Todo quedó bien? Confírmalo aquí: ${d.enlace}`,
  en_disputa: (s, d) =>
    `Hola ${primerNombre(s.cliente?.nombre ?? 'Cliente')}, recibimos tu reclamo sobre ${s.codigo}. ` +
    `Nuestro equipo lo revisa. Detalles: ${d.enlace}`,
  cerrada: (s, d) =>
    `Hola ${primerNombre(s.cliente?.nombre ?? 'Cliente')}, gracias por confiar en Fixer. ` +
    `Tu servicio ${s.codigo} quedó cerrado. Puedes ver el resumen aquí: ${d.enlace}`,
  cancelada: (s, d) =>
    `Hola ${primerNombre(s.cliente?.nombre ?? 'Cliente')}, tu solicitud ${s.codigo} quedó cancelada. ` +
    `Si quieres reprogramarla, respóndenos por este chat. Detalles: ${d.enlace}`,
}

export function enlaceSeguimiento(origen: string, token: string): string {
  return `${origen.replace(/\/$/, '')}/s/${token}`
}

/** Mensaje prellenado según el estado actual de la solicitud. */
export function mensajeWhatsApp(s: Solicitud, d: DatosPlantilla): string {
  const vigente = cotizacionVigente(s)
  return PLANTILLAS[s.estado](s, {
    ...d,
    enlace: enlaceSeguimiento(d.origen, s.token),
    monto: vigente ? formatoQ(vigente.montoCentavos) : null,
  })
}
