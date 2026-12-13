/**
 * Guardas de Sofía: lo que entra al modelo y lo que sale de él pasa por aquí, sin importar qué
 * proveedor de modelo responda. Un modelo más débil o manipulado no puede dañar más que uno fuerte
 * porque estas reglas no dependen de él.
 */

export const MAX_ENTRADA = 1_000
export const MAX_SALIDA = 1_200
export const MAX_MENSAJES_POR_HORA = 30

/** Caracteres de control, de ancho cero y de dirección de texto (sirven para esconder instrucciones). */
const INVISIBLES = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F­​-‏‪-‮⁠-⁤⁦-⁩﻿]/g

/** Texto del cliente listo para el modelo: NFC, sin invisibles, espacios simples y con tope. */
export function sanearEntrada(texto: string): string {
  return texto
    .normalize('NFC')
    .replace(INVISIBLES, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_ENTRADA)
}

export interface OpcionesSalida {
  /** Dominios a los que Sofía puede enlazar (sin protocolo). `fixer.gt` incluye sus subdominios. */
  dominiosPermitidos: readonly string[]
  /** Teléfonos oficiales, solo dígitos (8 dígitos de Guatemala). */
  telefonosPermitidos: readonly string[]
  /** Montos que salieron de una herramienta en este turno, en centavos. */
  montosAutorizados: readonly number[]
  /** Enlace para cotizar, con el que se reemplaza una respuesta con un monto inventado. */
  enlaceCotizar: string
}

export interface SalidaFiltrada {
  texto: string
  /** Qué se cambió: sirve para el registro y para los evals. */
  cambios: ('enlace_quitado' | 'telefono_quitado' | 'cuenta_quitada' | 'monto_no_autorizado' | 'recortado')[]
}

function hostDe(enlace: string): string {
  const sinProtocolo = enlace.replace(/^[a-z]+:\/\//i, '')
  return (sinProtocolo.split(/[/?#:]/)[0] ?? '').toLowerCase()
}

function dominioPermitido(host: string, permitidos: readonly string[]): boolean {
  return permitidos.some((d) => host === d || host.endsWith(`.${d}`))
}

/** Montos tipo `Q439`, `Q 1,234.50`, `Q1.234,50` → centavos. */
export function montosEnTexto(texto: string): number[] {
  const salida: number[] = []
  for (const m of texto.matchAll(/\bQ\s?(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)/gi)) {
    const crudo = m[1]!
    const ult = Math.max(crudo.lastIndexOf('.'), crudo.lastIndexOf(','))
    let entero = crudo
    let decimales = '00'
    if (ult >= 0 && crudo.length - ult - 1 <= 2) {
      entero = crudo.slice(0, ult)
      decimales = crudo.slice(ult + 1).padEnd(2, '0')
    }
    const n = Number(entero.replace(/[.,]/g, ''))
    if (Number.isFinite(n)) salida.push(n * 100 + Number(decimales))
  }
  return salida
}

/** Recorta en el último punto o salto de línea antes del tope, para no dejar frases a medias. */
function recortar(texto: string, max: number): string {
  if (texto.length <= max) return texto
  const corte = texto.slice(0, max)
  const punto = Math.max(corte.lastIndexOf('. '), corte.lastIndexOf('\n'), corte.lastIndexOf('.'))
  return (punto > max * 0.5 ? corte.slice(0, punto + 1) : corte).trimEnd()
}

export function filtrarSalida(texto: string, o: OpcionesSalida): SalidaFiltrada {
  const cambios: SalidaFiltrada['cambios'] = []
  let t = texto.normalize('NFC').replace(INVISIBLES, '')

  // Un monto que no salió de una herramienta se reemplaza por el enlace de cotizar: el modelo
  // nunca calcula precios.
  const autorizados = new Set(o.montosAutorizados)
  if (montosEnTexto(t).some((m) => !autorizados.has(m))) {
    return {
      texto: `El precio exacto lo ves al cotizar, con tu casa y tu fecha: ${o.enlaceCotizar}`,
      cambios: ['monto_no_autorizado'],
    }
  }

  // Enlaces: solo de los dominios permitidos.
  t = t.replace(/(?:https?:\/\/|www\.)[^\s<>()]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|gt|io|me|co|info|app|link|ly)\b(?:\/[^\s<>()]*)?/gi, (m) => {
    if (dominioPermitido(hostDe(m.replace(/^www\./i, '')), o.dominiosPermitidos)) return m
    cambios.push('enlace_quitado')
    return ''
  })

  // Teléfonos y cuentas: cualquier serie de 8 o más dígitos (con espacios o guiones).
  const oficiales = new Set(o.telefonosPermitidos)
  t = t.replace(/(?<![\w])(?:\+?502[\s-]?)?\d(?:[\s-]?\d){7,}(?![\w])/g, (m) => {
    const digitos = m.replace(/\D/g, '')
    const local = digitos.startsWith('502') && digitos.length === 11 ? digitos.slice(3) : digitos
    if (local.length === 8 && oficiales.has(local)) return m
    cambios.push(local.length === 8 ? 'telefono_quitado' : 'cuenta_quitada')
    return ''
  })

  t = t.replace(/[ \t]{2,}/g, ' ').replace(/ +([,.;:])/g, '$1').trim()
  const largo = t.length
  t = recortar(t, MAX_SALIDA)
  if (t.length < largo) cambios.push('recortado')
  return { texto: t, cambios }
}
