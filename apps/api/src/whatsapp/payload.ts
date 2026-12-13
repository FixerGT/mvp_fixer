import { z } from 'zod'

/**
 * Lo que Meta manda al webhook de WhatsApp Cloud API. Se lee con zod y solo lo que usamos;
 * lo demás se ignora. Un cuerpo que no encaja no tumba el webhook: se descarta.
 */

const textoCorto = z.string().max(4_096)

const mensajeSchema = z.object({
  id: z.string().min(1).max(200),
  from: z.string().regex(/^\d{8,15}$/),
  timestamp: z.string().optional(),
  type: z.string().max(40),
  text: z.object({ body: textoCorto }).optional(),
  button: z.object({ text: textoCorto }).optional(),
  interactive: z
    .object({
      button_reply: z.object({ title: textoCorto }).optional(),
      list_reply: z.object({ title: textoCorto }).optional(),
    })
    .optional(),
  location: z.object({ latitude: z.number(), longitude: z.number() }).optional(),
})

const estadoSchema = z.object({
  id: z.string().min(1).max(200),
  status: z.string().max(30),
  recipient_id: z.string().optional(),
  errors: z.array(z.object({ code: z.number().optional(), title: z.string().max(300).optional() })).optional(),
})

const valorSchema = z.object({
  messages: z.array(mensajeSchema).optional(),
  statuses: z.array(estadoSchema).optional(),
  contacts: z
    .array(z.object({ wa_id: z.string(), profile: z.object({ name: z.string().max(200).optional() }).optional() }))
    .optional(),
})

const cuerpoSchema = z.object({
  object: z.string().optional(),
  entry: z.array(z.object({ changes: z.array(z.object({ value: valorSchema.optional() })).optional() })).optional(),
})

export interface MensajeEntrante {
  wamid: string
  waId: string
  /** `text`, `interactive`, `button`, `location`, `image`, `audio`… */
  tipo: string
  /** Texto del mensaje o del botón. null si no tiene (imagen, audio, ubicación). */
  texto: string | null
  nombrePerfil: string | null
}

export interface EstadoEntrega {
  wamid: string
  estado: 'sent' | 'delivered' | 'read' | 'failed' | string
  error: string | null
}

export function leerPayload(crudo: unknown): { mensajes: MensajeEntrante[]; estados: EstadoEntrega[] } {
  const p = cuerpoSchema.safeParse(crudo)
  const salida = { mensajes: [] as MensajeEntrante[], estados: [] as EstadoEntrega[] }
  if (!p.success) return salida
  for (const e of p.data.entry ?? []) {
    for (const c of e.changes ?? []) {
      const v = c.value
      if (!v) continue
      const nombres = new Map((v.contacts ?? []).map((x) => [x.wa_id, x.profile?.name ?? null]))
      for (const m of v.messages ?? []) {
        const texto = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? null
        salida.mensajes.push({
          wamid: m.id,
          waId: m.from,
          tipo: m.type,
          texto,
          nombrePerfil: nombres.get(m.from) ?? null,
        })
      }
      for (const s of v.statuses ?? []) {
        salida.estados.push({
          wamid: s.id,
          estado: s.status,
          error: s.errors?.[0]?.title ?? null,
        })
      }
    }
  }
  return salida
}
