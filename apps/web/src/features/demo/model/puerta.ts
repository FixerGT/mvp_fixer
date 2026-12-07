import { createHmac, timingSafeEqual } from 'node:crypto'

/** Cookie httpOnly de quien ya escribió el código de la demo. No es el código del piloto. */
export const COOKIE_DEMO = 'fixer_demo'

export function firmaDemo(secreto: string): string {
  return createHmac('sha256', secreto).update('fixer-demo-v1').digest('base64url')
}

function mismosBytes(a: string, b: string): boolean {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ba.length !== bb.length) return false
  return timingSafeEqual(ba, bb)
}

export function codigoDemoValido(codigo: string, esperado: string): boolean {
  if (!/^\d{6}$/.test(esperado) || codigo.length !== esperado.length) return false
  return mismosBytes(codigo, esperado)
}

export function cookieDemoValida(valor: string | undefined, esperado: string): boolean {
  if (!valor || !/^\d{6}$/.test(esperado)) return false
  const firma = firmaDemo(esperado)
  if (valor.length !== firma.length) return false
  return mismosBytes(valor, firma)
}
