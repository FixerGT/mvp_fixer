import type { Solicitud } from './tipos'

function aleatorioSeguro(bytes: number): Uint8Array {
  const b = new Uint8Array(bytes)
  crypto.getRandomValues(b)
  return b
}

/**
 * QR (token de un solo servicio) y PIN de 4 dígitos para confirmar la llegada.
 * Se generan al asignar; si se reasigna, se generan otros.
 */
export function generarCodigosLlegada(): { qrToken: string; pin: string } {
  const qr = Array.from(aleatorioSeguro(16), (x) => x.toString(16).padStart(2, '0')).join('')
  const n = new Uint32Array(1)
  crypto.getRandomValues(n)
  const pin = String(n[0]! % 10_000).padStart(4, '0')
  return { qrToken: qr, pin }
}

/** Texto que lleva el QR: identifica el servicio y el token. No contiene datos personales. */
export function contenidoQrLlegada(s: Pick<Solicitud, 'codigo' | 'llegada'>): string | null {
  return s.llegada ? `FIXER:${s.codigo}:${s.llegada.qrToken}` : null
}

/** Lee el contenido de un QR de llegada. Devuelve null si no es un QR de Fixer. */
export function leerQrLlegada(texto: string): { codigo: string; qrToken: string } | null {
  const m = /^FIXER:(FX-\d{4,}):([a-f0-9]{32})$/.exec(texto.trim())
  return m ? { codigo: m[1]!, qrToken: m[2]! } : null
}

/**
 * Copia sin los códigos de llegada. Se usa para la bitácora y para todo lo que ve el equipo:
 * si el equipo viera el PIN, podría marcar una llegada sin que el cliente estuviera.
 */
export function sinSecretos(s: Solicitud): Solicitud {
  if (!s.llegada) return s
  return { ...s, llegada: { ...s.llegada, qrToken: '••••', pin: '••••' } }
}
