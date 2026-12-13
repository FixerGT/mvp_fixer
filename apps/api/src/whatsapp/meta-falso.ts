import { firmarCuerpo } from './firma'

/**
 * Meta falso para pruebas: un `fetch` que anota lo que se le manda y responde como la Graph API,
 * y ayudas para armar webhooks firmados. No toca la red.
 */

export interface LlamadaMeta {
  url: string
  cuerpo: Record<string, unknown>
  token: string
}

export function metaFalso(opciones: { falla?: (n: number) => { estado: number } | null } = {}) {
  const llamadas: LlamadaMeta[] = []
  let n = 0
  const fetchFalso = (async (entrada: string | URL | Request, init?: RequestInit) => {
    n++
    const falla = opciones.falla?.(n)
    if (falla) return new Response(JSON.stringify({ error: { message: 'falla simulada' } }), { status: falla.estado })
    const cabeceras = new Headers(init?.headers)
    llamadas.push({
      url: String(entrada),
      cuerpo: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>,
      token: (cabeceras.get('Authorization') ?? '').replace('Bearer ', ''),
    })
    return new Response(JSON.stringify({ messages: [{ id: `wamid.falso.${n}` }] }), { status: 200 })
  }) as typeof fetch
  return {
    fetch: fetchFalso,
    llamadas,
    /** Lo enviado como texto libre o plantilla, sin el sobre. */
    enviados: () => llamadas.filter((l) => l.cuerpo.type === 'text' || l.cuerpo.type === 'template'),
  }
}

/** Cuerpo de un webhook de Meta con un mensaje de texto. */
export function webhookDeTexto(d: { wamid: string; de: string; texto: string; nombre?: string }): string {
  return JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [
      {
        changes: [
          {
            value: {
              contacts: [{ wa_id: d.de, profile: { name: d.nombre ?? 'Prueba' } }],
              messages: [{ id: d.wamid, from: d.de, timestamp: '1', type: 'text', text: { body: d.texto } }],
            },
          },
        ],
      },
    ],
  })
}

export function webhookDeEstado(d: { wamid: string; estado: string }): string {
  return JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [{ changes: [{ value: { statuses: [{ id: d.wamid, status: d.estado, recipient_id: '50255551234' }] } }] }],
  })
}

/** Cabecera de firma de un cuerpo. */
export const firmaDe = (cuerpo: string, appSecret: string) => ({ 'X-Hub-Signature-256': firmarCuerpo(cuerpo, appSecret) })
