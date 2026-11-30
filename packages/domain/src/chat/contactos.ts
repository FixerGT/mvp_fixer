/**
 * Ocultar datos de contacto en el chat.
 *
 * Todo se coordina dentro de Fixer: si alguien escribe un teléfono, un correo, un usuario de
 * redes o un enlace, se reemplaza por «•••» antes de guardar el mensaje. El texto original no
 * se guarda en ningún lado.
 *
 * Se cuida no tapar lo normal de una conversación: montos («Q 250», «Q1,500.00»), horas
 * («8:30»), fechas («30/11/2026»), direcciones cortas («12-34, zona 10») y cantidades.
 * No detecta números escritos con letras («cinco cinco…»); para eso está la revisión del equipo.
 */

export const MARCA_OCULTO = '•••'

/** Aviso amable al autor cuando se ocultó algo de su mensaje. */
export const AVISO_CONTACTOS_OCULTOS =
  'Por tu seguridad, los números y enlaces se ocultan. Todo se coordina por aquí.'

/** Desde cuántos dígitos seguidos (con espacios o guiones) se trata como teléfono. */
const DIGITOS_TELEFONO = 7

/** Enlaces con protocolo o con «www.». */
const RE_URL = /(?:https?:\/\/|www\.)[^\s]+/giu

/** Atajos de mensajería: wa.me, t.me, m.me (Messenger). */
const RE_MENSAJERIA = /\b(?:wa|t|m)\.me\b(?:\/[^\s]*)?/giu

/**
 * Dominios sueltos («fixer.com.gt», «bit.ly/abc»). Solo terminaciones que no chocan con
 * palabras en español: «.me», «.es» o «.co» darían falsos positivos («Gracias.Me avisas»).
 */
const TLDS = 'com|net|org|gt|ly|io|app|info|biz|link|xyz|site|online|store|page'
const RE_DOMINIO = new RegExp(
  `[\\p{L}\\p{N}-]+(?:\\.[\\p{L}\\p{N}-]+)*\\.(?:${TLDS})(?![\\p{L}\\p{N}])(?:\\/[^\\s]*)?`,
  'giu',
)

/** Correos y usuarios de redes: «rosa@correo.com», «@rosa_limpia». Una «@» suelta no cuenta. */
const RE_ARROBA = /[\p{L}\p{N}._%+-]*@[\p{L}\p{N}._-]+/gu

/** Correos dictados: «rosa arroba gmail punto com». */
const RE_ARROBA_ESCRITA = /[\p{L}\p{N}._-]+\s+arroba\s+[\p{L}\p{N}._-]+(?:\s+punto\s+\p{L}+)*/giu

/** Dígitos separados por espacios, guiones, puntos o paréntesis (hasta 3 entre grupos). */
const RE_NUMEROS = /\+?\(?\d(?:[\s\-.()]{0,3}\d)+\)?/gu

/** Formato de monto: «250», «1,500», «1.250.000», «350.00». */
const RE_MONTO = /^\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?$|^\d+(?:[.,]\d{1,2})?$/

/** Moneda justo antes del número: «Q», «Q.», «GTQ», «$», «US$». */
const RE_MONEDA_ANTES = /(?:\bQ|\bGTQ|\$)\.?\s*$/iu

function cuentaDigitos(s: string): number {
  return s.replace(/\D/g, '').length
}

/** «30/11/2026», «30-11-26», «2026-11-30», «30 11 2026». */
function esFecha(s: string): boolean {
  const partes = s.split(/[\s\-./]+/).filter(Boolean)
  if (partes.length !== 3) return false
  const [a, b, c] = partes.map(Number) as [number, number, number]
  const anio = (t: string, n: number) =>
    (t.length === 4 && n >= 1900 && n <= 2099) || t.length === 2
  if (partes[0]!.length <= 2 && partes[1]!.length <= 2 && anio(partes[2]!, c)) {
    return a >= 1 && a <= 31 && b >= 1 && b <= 12
  }
  if (partes[0]!.length === 4 && anio(partes[0]!, a) && partes[1]!.length <= 2 && partes[2]!.length <= 2) {
    return b >= 1 && b <= 12 && c >= 1 && c <= 31
  }
  return false
}

/** Monto o rango de montos después de «Q»: «Q 1,500», «Q1500 - 2000». */
function esMonto(numero: string, antes: string): boolean {
  if (!RE_MONEDA_ANTES.test(antes)) return false
  return numero
    .split(/\s*-\s*/)
    .every((parte) => RE_MONTO.test(parte.trim()) && cuentaDigitos(parte) <= 9)
}

function ocultarNumeros(texto: string): { texto: string; ocultado: boolean } {
  let ocultado = false
  const nuevo = texto.replace(RE_NUMEROS, (m: string, offset: number) => {
    if (cuentaDigitos(m) < DIGITOS_TELEFONO) return m
    const limpio = m.replace(/^[(]+|[)]+$/g, '')
    if (esFecha(limpio)) return m
    if (esMonto(limpio, texto.slice(Math.max(0, offset - 6), offset))) return m
    ocultado = true
    return MARCA_OCULTO
  })
  return { texto: nuevo, ocultado }
}

function reemplazar(texto: string, re: RegExp): { texto: string; ocultado: boolean } {
  let ocultado = false
  const nuevo = texto.replace(re, () => {
    ocultado = true
    return MARCA_OCULTO
  })
  return { texto: nuevo, ocultado }
}

export interface TextoRevisado {
  /** El texto con los contactos reemplazados por «•••». */
  texto: string
  /** true si se ocultó algo: se muestra el aviso al autor y el equipo lo ve marcado. */
  ocultado: boolean
}

/**
 * Reemplaza teléfonos, correos, usuarios de redes y enlaces por «•••».
 * Función pura: no guarda ni registra el texto original.
 */
export function ocultarContactos(texto: string): TextoRevisado {
  let actual = texto
  let ocultado = false
  // Primero los enlaces (para que «wa.me/50255551234» salga entero), luego correos y números.
  for (const re of [RE_URL, RE_MENSAJERIA, RE_ARROBA_ESCRITA, RE_ARROBA, RE_DOMINIO]) {
    const r = reemplazar(actual, re)
    actual = r.texto
    ocultado ||= r.ocultado
  }
  const n = ocultarNumeros(actual)
  // Dos «•••» seguidos (p. ej. «+502 •••») se dejan en uno.
  const final = n.texto.replace(/•••(?:[\s\-.()+]*•••)+/g, MARCA_OCULTO)
  return { texto: final, ocultado: ocultado || n.ocultado }
}
