import { createHmac, timingSafeEqual } from 'node:crypto'

/** Ids de persona: los de la semilla (`p-rosa`) y los uuid que genera la API. */
const ID_RE = /^[a-z0-9_-]{1,64}$/i
const DIAS = 7

function firmar(secreto: string, proveedorId: string, exp: number): string {
  return createHmac('sha256', secreto).update(`cal:${proveedorId}:${exp}`).digest('base64url')
}

/** Enlace que vence a los 7 días. Google lo vuelve a pedir sin la cookie de sesión. */
export function enlaceCalendario(secreto: string, base: string, proveedorId: string, ahoraMs: number): string {
  const exp = Math.floor(ahoraMs / 1000) + DIAS * 24 * 60 * 60
  const p = new URLSearchParams({
    p: proveedorId,
    exp: String(exp),
    f: firmar(secreto, proveedorId, exp),
  })
  return `${base}/v1/calendario/personal.ics?${p}`
}

/** Id de la persona si la firma es buena y no venció. Si no, null. `ahora` en ms. */
export function firmaCalendarioVigente(
  secreto: string,
  q: { p?: string; exp?: string; f?: string },
  ahora: number,
): string | null {
  const { p, exp, f } = q
  if (!p || !exp || !f || !ID_RE.test(p) || !/^\d{1,12}$/.test(exp)) return null
  if (Number(exp) * 1000 < ahora) return null
  const esperada = Buffer.from(firmar(secreto, p, Number(exp)))
  const recibida = Buffer.from(f)
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null
  return p
}
