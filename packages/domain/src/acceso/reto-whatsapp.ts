/**
 * Entrada con WhatsApp: en lugar de mandarte un código (que cuesta una plantilla), te pedimos que
 * nos escribas tú una frase corta. Como el mensaje llega desde tu número, eso prueba que el
 * teléfono es tuyo, y no nos cuesta nada.
 *
 * La frase se guarda como hash (en la API, con el pepper). Aquí viven solo las reglas.
 */

export const REGLAS_RETO = {
  prefijo: 'FX-',
  largo: 6,
  vigenciaMinutos: 10,
  maxPorHora: 5,
} as const

/** Sin 0/O, 1/I/L ni U/V: no se confunden al leerlas o escribirlas. */
const ALFABETO = 'ABCDEFGHJKMNPQRSTWXYZ23456789'

export function generarFrase(azar: (maximo: number) => number): string {
  let s = ''
  for (let i = 0; i < REGLAS_RETO.largo; i++) s += ALFABETO[azar(ALFABETO.length)]
  return `${REGLAS_RETO.prefijo}${s}`
}

/** Busca la frase dentro del mensaje, aunque venga en minúsculas, con espacios o dentro de una oración. */
export function extraerFrase(mensaje: string): string | null {
  const m = mensaje
    .toUpperCase()
    .match(new RegExp(`FX[\\s-]?([A-Z0-9](?:[\\s-]?[A-Z0-9]){${REGLAS_RETO.largo - 1}})\\b`))
  if (!m) return null
  const cuerpo = m[1]!.replace(/[\s-]/g, '')
  return cuerpo.length === REGLAS_RETO.largo ? `${REGLAS_RETO.prefijo}${cuerpo}` : null
}

export interface RetoWhatsapp {
  id: string
  /** Teléfono de 8 dígitos que quiere entrar. */
  telefono: string
  tipo: 'cliente' | 'proveedor' | 'equipo'
  hashFrase: string
  creadoEn: string
  venceEn: string
  cumplidoEn: string | null
}

export function venceEnReto(ahora: string): string {
  return new Date(Date.parse(ahora) + REGLAS_RETO.vigenciaMinutos * 60_000).toISOString()
}

/** Cuántos retos se pueden pedir por hora y teléfono. */
export function puedePedirReto(retosEnLaUltimaHora: number): boolean {
  return retosEnLaUltimaHora < REGLAS_RETO.maxPorHora
}

export type ResultadoReto =
  | { ok: true }
  | { ok: false; motivo: 'vencido' | 'ya_usado' | 'otro_numero' | 'no_coincide' }

/**
 * ¿Este mensaje cumple el reto? Tiene que venir del mismo número, antes de vencer, una sola vez y
 * con la frase correcta. Si llega desde otro número se ignora (y se registra), para que nadie
 * pueda entrar a la cuenta de otra persona reenviando su frase.
 */
export function evaluarMensajeReto(
  reto: RetoWhatsapp,
  mensaje: { telefonoRemitente: string; hashFrase: string; ahora: string },
): ResultadoReto {
  if (reto.cumplidoEn) return { ok: false, motivo: 'ya_usado' }
  if (Date.parse(mensaje.ahora) > Date.parse(reto.venceEn)) return { ok: false, motivo: 'vencido' }
  if (mensaje.telefonoRemitente !== reto.telefono) return { ok: false, motivo: 'otro_numero' }
  if (mensaje.hashFrase !== reto.hashFrase) return { ok: false, motivo: 'no_coincide' }
  return { ok: true }
}

/** Enlace que abre WhatsApp con el mensaje ya escrito. `numero` en formato internacional sin `+`. */
export function enlaceWaMe(numero: string, frase: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(`Mi código Fixer es ${frase}`)}`
}
