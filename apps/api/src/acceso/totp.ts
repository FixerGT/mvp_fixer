import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto'

/**
 * Segundo factor para el equipo: TOTP (RFC 6238, HMAC-SHA1, 6 dígitos, 30 s), que es lo que
 * entienden Google Authenticator, Microsoft Authenticator, 1Password y Authy.
 * El secreto se guarda cifrado (AES-256-GCM) con una llave derivada del pepper: con solo una
 * copia de la base no se puede generar el código.
 */

export const PERIODO_SEG = 30
export const DIGITOS = 6
/** Tolerancia de reloj: el paso anterior y el siguiente. */
const VENTANA = 1

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function base32(bytes: Buffer): string {
  let bits = 0
  let valor = 0
  let salida = ''
  for (const b of bytes) {
    valor = (valor << 8) | b
    bits += 8
    while (bits >= 5) {
      salida += ALFABETO[(valor >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) salida += ALFABETO[(valor << (5 - bits)) & 31]
  return salida
}

export function desdeBase32(texto: string): Buffer {
  const limpio = texto.replace(/[\s=-]/g, '').toUpperCase()
  let bits = 0
  let valor = 0
  const bytes: number[] = []
  for (const c of limpio) {
    const i = ALFABETO.indexOf(c)
    if (i < 0) throw new Error('Secreto TOTP inválido.')
    valor = (valor << 5) | i
    bits += 5
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(bytes)
}

/** Secreto nuevo de 160 bits, en base32. */
export function secretoNuevo(): string {
  return base32(randomBytes(20))
}

/** Código del paso `paso` (cada 30 s desde 1970). */
export function codigoDelPaso(secretoBase32: string, paso: number): string {
  const contador = Buffer.alloc(8)
  contador.writeBigUInt64BE(BigInt(paso))
  const h = createHmac('sha1', desdeBase32(secretoBase32)).update(contador).digest()
  const o = h[h.length - 1]! & 0x0f
  const n =
    ((h[o]! & 0x7f) << 24) | (h[o + 1]! << 16) | (h[o + 2]! << 8) | h[o + 3]!
  return String(n % 10 ** DIGITOS).padStart(DIGITOS, '0')
}

export function pasoDe(ahoraMs: number): number {
  return Math.floor(ahoraMs / 1000 / PERIODO_SEG)
}

/**
 * Verifica el código dentro de la ventana. Devuelve el paso aceptado (para que quien llama
 * recuerde el último y no deje usar el mismo código dos veces) o null.
 */
export function verificarTotp(
  secretoBase32: string,
  codigo: string,
  ahoraMs: number,
  ultimoPasoUsado = -1,
): number | null {
  if (!/^\d{6}$/.test(codigo)) return null
  const centro = pasoDe(ahoraMs)
  let aceptado: number | null = null
  // Se recorren todos los pasos de la ventana sin cortar antes: tiempo constante.
  for (let d = -VENTANA; d <= VENTANA; d++) {
    const paso = centro + d
    const esperado = Buffer.from(codigoDelPaso(secretoBase32, paso))
    const recibido = Buffer.from(codigo)
    if (timingSafeEqual(esperado, recibido) && paso > ultimoPasoUsado && aceptado === null) {
      aceptado = paso
    }
  }
  return aceptado
}

/** Enlace para las apps de autenticación (también sirve como texto del código QR). */
export function urlOtpauth(secretoBase32: string, cuenta: string, emisor = 'Fixer'): string {
  const etiqueta = encodeURIComponent(`${emisor}:${cuenta}`)
  return `otpauth://totp/${etiqueta}?secret=${secretoBase32}&issuer=${encodeURIComponent(emisor)}&algorithm=SHA1&digits=${DIGITOS}&period=${PERIODO_SEG}`
}

function llave(pepper: string): Buffer {
  return Buffer.from(hkdfSync('sha256', pepper, 'fixer-totp', 'secreto-v1', 32))
}

/** `iv.etiqueta.cifrado`, todo en base64url. */
export function cifrarSecreto(pepper: string, secretoBase32: string): string {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', llave(pepper), iv)
  const cifrado = Buffer.concat([c.update(secretoBase32, 'utf8'), c.final()])
  return [iv, c.getAuthTag(), cifrado].map((b) => b.toString('base64url')).join('.')
}

export function descifrarSecreto(pepper: string, guardado: string): string {
  const [iv, etiqueta, cifrado] = guardado.split('.').map((p) => Buffer.from(p ?? '', 'base64url'))
  if (!iv || !etiqueta || !cifrado) throw new Error('Secreto TOTP dañado.')
  const d = createDecipheriv('aes-256-gcm', llave(pepper), iv)
  d.setAuthTag(etiqueta)
  return Buffer.concat([d.update(cifrado), d.final()]).toString('utf8')
}
