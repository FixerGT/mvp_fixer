import type { ErrorRepo } from '@fixer/data'
import { leerQrLlegada } from '@fixer/domain'

export type LecturaQr =
  { ok: true; qrToken: string } | { ok: false; motivo: 'no_es_de_fixer' | 'otro_servicio' }

/**
 * Revisa el texto de un QR antes de enviarlo: que sea de Fixer y de este servicio.
 * Así un QR equivocado no gasta uno de los intentos.
 */
export function interpretarQr(texto: string, codigoServicio: string): LecturaQr {
  const qr = leerQrLlegada(texto)
  if (!qr) return { ok: false, motivo: 'no_es_de_fixer' }
  if (qr.codigo !== codigoServicio) return { ok: false, motivo: 'otro_servicio' }
  return { ok: true, qrToken: qr.qrToken }
}

export const MENSAJE_QR: Record<Extract<LecturaQr, { ok: false }>['motivo'], string> = {
  no_es_de_fixer: 'Ese código no es de Fixer. Pide al cliente que te muestre el QR de Fixer.',
  otro_servicio: 'Ese QR es de otro servicio. Pide al cliente el QR de hoy.',
}

/** El PIN son 4 números. Quita espacios y lo que no sea número. */
export function limpiarPin(texto: string): string {
  return texto.replace(/\D/g, '').slice(0, 4)
}

export function pinCompleto(pin: string): boolean {
  return /^\d{4}$/.test(pin)
}

export interface MensajePersonal {
  texto: string
  /** Si hay que llamar a Fixer para resolverlo. */
  llamar: boolean
}

function intentosRestantes(mensaje: string): string {
  const m = /(\d+)\s+intento/.exec(mensaje)
  if (!m) return 'Revisa el código e intenta otra vez.'
  const n = Number(m[1])
  return n === 1 ? 'Te queda 1 intento.' : `Te quedan ${n} intentos.`
}

/** Errores en palabras simples para quien hace el servicio. */
export function mensajeParaPersonal(e: ErrorRepo): MensajePersonal {
  switch (e.codigo) {
    case 'CODIGO_INCORRECTO':
      return {
        texto: `El código no es el correcto. ${intentosRestantes(e.mensaje)}`,
        llamar: false,
      }
    case 'LLEGADA_BLOQUEADA':
      return {
        texto: 'El código se bloqueó por muchos intentos. Llama a Fixer y te ayudamos.',
        llamar: true,
      }
    case 'FUERA_DE_FECHA':
      return { texto: 'Este código solo sirve el día del servicio.', llamar: true }
    case 'SIN_PERMISO':
      return { texto: 'Este servicio ya no está a tu nombre. Llama a Fixer.', llamar: true }
    case 'ESTADO_INVALIDO':
      return { texto: 'Este servicio cambió. Revisa tu lista o llama a Fixer.', llamar: true }
    case 'DATOS_INVALIDOS':
      return { texto: 'Escribe los 4 números del PIN.', llamar: false }
    case 'NO_ENCONTRADA':
      return { texto: 'No encontramos este servicio. Llama a Fixer.', llamar: true }
    default:
      return { texto: `${e.mensaje} Si sigue igual, llama a Fixer.`, llamar: true }
  }
}
