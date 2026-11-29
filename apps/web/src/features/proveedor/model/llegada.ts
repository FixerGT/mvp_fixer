import type { ErrorRepo } from '@fixer/data'
import { leerQrLlegada } from '@fixer/domain'

/** Cómo confirma la llegada quien hace el servicio. */
export type ModoLlegada = 'qr' | 'codigo' | 'nadie'

export type LecturaQr =
  | { ok: true; contenido: string }
  | { ok: false; motivo: 'no_es_de_fixer' | 'otro_servicio' }

/**
 * Revisa el QR antes de enviarlo: que sea de Fixer y de este servicio.
 * Así un QR equivocado no gasta uno de los intentos (el dominio tampoco los cuenta).
 */
export function interpretarQr(texto: string, codigoServicio: string): LecturaQr {
  const qr = leerQrLlegada(texto)
  if (!qr) return { ok: false, motivo: 'no_es_de_fixer' }
  if (qr.codigo !== codigoServicio) return { ok: false, motivo: 'otro_servicio' }
  return { ok: true, contenido: texto.trim() }
}

export const MENSAJE_QR: Record<Extract<LecturaQr, { ok: false }>['motivo'], string> = {
  no_es_de_fixer: 'Ese código no es de Fixer. Pide al cliente el QR de Fixer.',
  otro_servicio: 'Ese QR es de otro servicio. Pide al cliente el QR de hoy.',
}

/** El código son 4 números: quita espacios y lo que no sea número. */
export function limpiarCodigo(texto: string): string {
  return texto.replace(/\D/g, '').slice(0, 4)
}

export function codigoCompleto(codigo: string): boolean {
  return /^\d{4}$/.test(codigo)
}

/** Modo con el que abre la pantalla: QR si el teléfono puede leerlo; si no, el código. */
export function modoInicial(opciones: { bloqueada: boolean; puedeLeerQr: boolean }): ModoLlegada {
  if (opciones.bloqueada) return 'nadie'
  return opciones.puedeLeerQr ? 'qr' : 'codigo'
}

/** Errores en palabras simples para quien hace el servicio. */
export function mensajeLlegada(e: ErrorRepo): string {
  switch (e.codigo) {
    case 'CODIGO_INCORRECTO':
    case 'QR_AJENO':
    case 'FUERA_DE_FECHA':
      return e.mensaje
    case 'LLEGADA_BLOQUEADA':
      return 'Se bloqueó la confirmación con código. Marca tu llegada sin código o llama a Fixer.'
    case 'SIN_PERMISO':
      return 'Este servicio ya no está a tu nombre. Llama a Fixer.'
    case 'DATOS_INVALIDOS':
      return 'Revisa la foto y el código.'
    default:
      return e.mensaje
  }
}
