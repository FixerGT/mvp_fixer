import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto'
import { REGLAS_ACCESO, type TipoCuenta } from '@fixer/domain'

/**
 * Secretos del acceso. Nada de esto se guarda en claro:
 *  - código de 6 dígitos → HMAC-SHA256 con `FIXER_PEPPER` (el pepper vive fuera de la base:
 *    con solo una copia de la base no se pueden probar los 10⁶ códigos);
 *  - token de sesión y permiso de alta → 32 bytes aleatorios; se guarda su SHA-256.
 */

/** Código de 6 dígitos con el generador criptográfico de Node. */
export function codigoAleatorio(digitos: number = REGLAS_ACCESO.digitosCodigo): string {
  return String(randomInt(0, 10 ** digitos)).padStart(digitos, '0')
}

/** El hash depende de la entrada y del teléfono: el mismo código en otra cuenta da otro hash. */
export function hashCodigo(
  pepper: string,
  d: { tipo: TipoCuenta; telefono: string; codigo: string },
): string {
  return createHmac('sha256', pepper).update(`${d.tipo}:${d.telefono}:${d.codigo}`).digest('hex')
}

export function tokenAleatorio(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** Teléfono para registros: solo los 2 últimos dígitos. */
export function telefonoOculto(telefono: string): string {
  return `••••••${telefono.slice(-2)}`
}

/** Hash de la frase del reto de WhatsApp: con el pepper, para que una copia de la base no la revele. */
export function hashFrase(pepper: string, frase: string): string {
  return createHmac('sha256', pepper).update(`reto-whatsapp:${frase}`).digest('hex')
}
