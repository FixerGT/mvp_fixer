import type { ConfigWhatsapp } from '../config'

/**
 * Cliente de la Graph API de Meta para WhatsApp. Solo lo que usamos: texto libre (dentro de la
 * ventana de 24 h desde el último mensaje de la persona), plantillas (fuera de ella) y marcar leído.
 * `fetch` se inyecta: las pruebas usan el Meta falso, que no toca la red.
 */

export const VENTANA_HORAS = 24

export interface ClienteMeta {
  enviarTexto(waId: string, texto: string): Promise<{ wamid: string }>
  enviarPlantilla(
    waId: string,
    nombre: string,
    parametros: readonly string[],
    opciones?: { idioma?: string; botonUrl?: string },
  ): Promise<{ wamid: string }>
  marcarLeido(wamid: string): Promise<void>
}

export class ErrorMeta extends Error {
  constructor(
    mensaje: string,
    readonly estado: number,
  ) {
    super(mensaje)
  }
}

/** ¿Se puede responder con texto libre? Solo si la persona escribió hace menos de 24 horas. */
export function ventanaAbierta(ultimoEntranteEn: string | null, ahora: string): boolean {
  if (!ultimoEntranteEn) return false
  return Date.parse(ahora) - Date.parse(ultimoEntranteEn) < VENTANA_HORAS * 3_600_000
}

export function crearClienteMeta(config: ConfigWhatsapp, fetchFn: typeof fetch = fetch): ClienteMeta {
  const base = `https://graph.facebook.com/${config.graphVersion}/${config.phoneNumberId}`

  async function llamar(cuerpo: Record<string, unknown>): Promise<{ messages?: { id: string }[] }> {
    const r = await fetchFn(`${base}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', ...cuerpo }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!r.ok) {
      // El cuerpo de error de Meta no lleva datos nuestros, pero se recorta por si acaso.
      const detalle = (await r.text().catch(() => '')).slice(0, 200)
      throw new ErrorMeta(`WhatsApp respondió ${r.status}: ${detalle}`, r.status)
    }
    return (await r.json()) as { messages?: { id: string }[] }
  }

  return {
    async enviarTexto(waId, texto) {
      const r = await llamar({ to: waId, type: 'text', text: { body: texto, preview_url: false } })
      return { wamid: r.messages?.[0]?.id ?? '' }
    },
    async enviarPlantilla(waId, nombre, parametros, opciones = {}) {
      const componentes: unknown[] = []
      if (parametros.length) {
        componentes.push({ type: 'body', parameters: parametros.map((text) => ({ type: 'text', text })) })
      }
      if (opciones.botonUrl) {
        componentes.push({ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: opciones.botonUrl }] })
      }
      const r = await llamar({
        to: waId,
        type: 'template',
        template: { name: nombre, language: { code: opciones.idioma ?? 'es' }, components: componentes },
      })
      return { wamid: r.messages?.[0]?.id ?? '' }
    },
    async marcarLeido(wamid) {
      await llamar({ status: 'read', message_id: wamid })
    },
  }
}
