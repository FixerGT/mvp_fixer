import { hoyEnGuatemala } from '../util/tiempo'
import type { Actor, Solicitud } from './tipos'
import type { Verificacion } from './verificacion'

/** Formas de confirmar la llegada en persona. */
export type MetodoPresencial = 'qr' | 'codigo'

/** Lo que el cliente muestra o dicta a quien llega. Solo lo obtiene el cliente dueño. */
export interface CodigosLlegada {
  /** 4 dígitos, de respaldo si no se puede leer el QR. */
  codigo: string
  /** Texto del QR: `FIXER:<código de solicitud>:<token de 32 hex>`. */
  contenidoQr: string
}

/** Lo que se ve en lugar de un secreto. */
export const MASCARA_SECRETO = '••••'

function aleatorioSeguro(bytes: number): Uint8Array {
  const b = new Uint8Array(bytes)
  crypto.getRandomValues(b)
  return b
}

/**
 * Código de 4 dígitos y token del QR para confirmar la llegada.
 * Se generan al asignar; si se reasigna, se generan otros y los anteriores dejan de servir.
 */
export function generarCodigosLlegada(): { codigo: string; qrToken: string } {
  const qrToken = Array.from(aleatorioSeguro(16), (x) => x.toString(16).padStart(2, '0')).join('')
  const n = new Uint32Array(1)
  crypto.getRandomValues(n)
  const codigo = String(n[0]! % 10_000).padStart(4, '0')
  return { codigo, qrToken }
}

/** Texto que lleva el QR: identifica el servicio y el token. No contiene datos personales. */
export function contenidoQrLlegada(s: Pick<Solicitud, 'codigo' | 'verificacion'>): string | null {
  const token = s.verificacion.qrToken
  return token ? `FIXER:${s.codigo}:${token}` : null
}

/** Lee el texto de un QR de llegada. Devuelve null si no es un QR de Fixer. */
export function leerQrLlegada(texto: string): { codigo: string; qrToken: string } | null {
  const m = /^FIXER:(FX-\d{4,}):([a-f0-9]{32})$/.exec(texto.trim())
  return m ? { codigo: m[1]!, qrToken: m[2]! } : null
}

/** Compara sin cortar en el primer carácter distinto. */
function iguales(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false
  let dif = 0
  for (let i = 0; i < a.length; i++) dif |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return dif === 0
}

/**
 * Resultado de revisar lo que presenta quien llega.
 * - `ajeno`: un QR que no es de Fixer o es de otro servicio. No gasta intentos.
 * - `incorrecto`: QR de este servicio con otro token, o un código que no coincide. Gasta un intento.
 */
export type RevisionPresencial = 'correcto' | 'incorrecto' | 'ajeno'

/**
 * Única regla para validar el QR y el código de 4 dígitos.
 * Para `qr`, `valor` es el texto completo leído del QR.
 */
export function revisarPresencial(
  s: Pick<Solicitud, 'codigo' | 'verificacion'>,
  metodo: MetodoPresencial,
  valor: string,
): RevisionPresencial {
  const v = s.verificacion
  if (metodo === 'qr') {
    const qr = leerQrLlegada(valor)
    if (!qr || qr.codigo !== s.codigo) return 'ajeno'
    return iguales(qr.qrToken, v.qrToken ?? '') ? 'correcto' : 'incorrecto'
  }
  return iguales(valor.trim(), v.codigoLlegada) ? 'correcto' : 'incorrecto'
}

/** Intentos fallidos y bloqueo, con valores por defecto para datos guardados antes del QR. */
export function estadoIntentos(v: Verificacion): { fallidos: number; bloqueada: boolean } {
  return { fallidos: v.intentosFallidos ?? 0, bloqueada: v.bloqueada ?? false }
}

/**
 * Copia sin el código ni el token del QR. Se usa en la bitácora y en todo lo que leen
 * el equipo y el personal: si el equipo viera el código, podría marcar una llegada
 * sin que el cliente estuviera.
 */
export function sinSecretos(s: Solicitud): Solicitud {
  const v = s.verificacion
  if (!v.codigoLlegada && !v.qrToken) return s
  return {
    ...s,
    verificacion: {
      ...v,
      codigoLlegada: v.codigoLlegada ? MASCARA_SECRETO : '',
      qrToken: v.qrToken ? MASCARA_SECRETO : '',
    },
  }
}

/**
 * Códigos de llegada para el cliente dueño: solo el día del servicio (hora de Guatemala),
 * con el servicio asignado y si la confirmación en persona no está bloqueada.
 */
export function codigosLlegadaPara(
  s: Solicitud,
  actor: Pick<Actor, 'tipo' | 'id'>,
  ahora: string,
): CodigosLlegada | null {
  if (actor.tipo !== 'cliente' || actor.id !== s.clienteId) return null
  if (s.estado !== 'asignada') return null
  if (s.fecha !== hoyEnGuatemala(new Date(ahora))) return null
  if (estadoIntentos(s.verificacion).bloqueada) return null
  const contenidoQr = contenidoQrLlegada(s)
  if (!contenidoQr || !/^\d{4}$/.test(s.verificacion.codigoLlegada)) return null
  return { codigo: s.verificacion.codigoLlegada, contenidoQr }
}
