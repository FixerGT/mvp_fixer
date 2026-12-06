import type { Entorno } from '../config'
import type { PedidoCodigo } from './enviador'

/** Remitente de Resend mientras `fixer.gt` no esté verificado. */
export const REMITENTE_CORREO_PRUEBA = 'Fixer <onboarding@resend.dev>'

const URL_RESEND = 'https://api.resend.com/emails'

export interface OpcionesResend {
  entorno: Entorno
  /** Sin llave, no se manda nada. */
  apiKey: string | null
  /** Copia para probar. En producción no se usa. */
  correoPrueba: string | null
  desde: string
  fetch?: typeof fetch
  salida?: (linea: string) => void
}

/**
 * Correo del código, apagado si no hay llave. No reemplaza a WhatsApp: solo manda el código
 * cuando la cuenta ya tiene correo, y una copia de prueba fuera de producción.
 * El registro no lleva el código, el teléfono ni la dirección de correo.
 */
export function enviadorResend(op: OpcionesResend) {
  const salida = op.salida ?? (() => {})
  const fetchImpl = op.fetch ?? fetch
  const llave = op.apiKey?.trim() || null

  return {
    async enviar(pedido: PedidoCodigo): Promise<void> {
      if (!llave) return
      const destinos = destinosDeCorreo({
        entorno: op.entorno,
        correo: pedido.correo,
        correoPrueba: op.correoPrueba,
      })
      if (destinos.length === 0) return

      let alguno = false
      for (const destino of destinos) {
        const bien = await mandar(fetchImpl, salida, {
          llave,
          desde: op.desde,
          destino,
          codigo: pedido.codigo,
        })
        if (bien) alguno = true
      }
      if (!alguno) {
        throw new Error('No pudimos enviar el código por correo.')
      }
    },
  }
}

/** A quién se le manda. La copia de prueba no sale en producción. */
export function destinosDeCorreo(op: {
  entorno: Entorno
  correo: string | null
  correoPrueba: string | null
}): string[] {
  const destinos: string[] = []
  const cuenta = correoUtil(op.correo)
  if (cuenta) destinos.push(cuenta)
  if (op.entorno === 'produccion') return destinos
  const prueba = correoUtil(op.correoPrueba)
  if (prueba && !destinos.some((d) => d.toLowerCase() === prueba.toLowerCase())) {
    destinos.push(prueba)
  }
  return destinos
}

export function correoUtil(valor: string | null | undefined): string | null {
  const t = valor?.trim() ?? ''
  if (!t || t.length > 200) return null
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t)) return null
  return t
}

/** Texto del código. No lleva la dirección de la casa ni el teléfono. */
export function textoCodigo(codigo: string): string {
  return [
    `Tu código de Fixer es ${codigo}.`,
    '',
    'Vence en 10 minutos. No lo compartas con nadie.',
    '',
    'Si tú no lo pediste, ignora este correo.',
  ].join('\n')
}

async function mandar(
  fetchImpl: typeof fetch,
  salida: (linea: string) => void,
  d: { llave: string; desde: string; destino: string; codigo: string },
): Promise<boolean> {
  try {
    const res = await fetchImpl(URL_RESEND, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${d.llave}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: d.desde,
        to: [d.destino],
        subject: 'Tu código de Fixer',
        text: textoCodigo(d.codigo),
      }),
      signal: AbortSignal.timeout(8_000),
    })
    if (!res.ok) {
      salida(`[acceso] el correo no salió (${res.status})`)
      return false
    }
    salida('[acceso] código enviado por correo')
    return true
  } catch {
    salida('[acceso] el correo no salió')
    return false
  }
}
