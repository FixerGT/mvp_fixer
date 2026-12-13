import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Meta firma cada llamada al webhook: `X-Hub-Signature-256: sha256=<hex>`, HMAC-SHA256 del
 * cuerpo crudo con el secreto de la app. Se verifica sobre el texto tal como llegó (no sobre el
 * JSON ya leído) y con comparación de tiempo constante.
 */
export function firmarCuerpo(cuerpoCrudo: string, appSecret: string): string {
  return `sha256=${createHmac('sha256', appSecret).update(cuerpoCrudo, 'utf8').digest('hex')}`
}

export function firmaValida(cuerpoCrudo: string, cabecera: string | undefined, appSecret: string): boolean {
  if (!cabecera) return false
  const esperada = Buffer.from(firmarCuerpo(cuerpoCrudo, appSecret))
  const recibida = Buffer.from(cabecera)
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida)
}
