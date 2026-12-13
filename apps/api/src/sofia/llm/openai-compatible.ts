import { z } from 'zod'
import type { EntradaCadena } from '../../config'
import { ErrorLLM, type MensajeLLM, type PeticionLLM, type ProveedorLLM, type RespuestaLLM } from './puerto'

/**
 * Un solo adaptador para todo lo que habla el formato de "chat completions": OpenAI, Groq, xAI,
 * DeepSeek, Moonshot, Qwen y servidores locales (Ollama, vLLM). Solo cambian `baseUrl`, la clave
 * y el modelo. Antes de activar un proveedor se prueba con un caso real y con los evals: cada uno
 * tiene sus particularidades (por ejemplo, qué nombre lleva el tope de tokens).
 */

const respuestaSchema = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullable().optional(),
        message: z.object({
          content: z.string().nullable().optional(),
          tool_calls: z
            .array(z.object({ id: z.string(), function: z.object({ name: z.string(), arguments: z.string() }) }))
            .optional(),
        }),
      }),
    )
    .min(1),
  usage: z
    .object({
      prompt_tokens: z.number().optional(),
      completion_tokens: z.number().optional(),
      prompt_tokens_details: z.object({ cached_tokens: z.number().optional() }).optional(),
    })
    .optional(),
})

type Mensaje = Record<string, unknown>

function aMensajes(sistema: string, mensajes: MensajeLLM[]): Mensaje[] {
  const salida: Mensaje[] = [{ role: 'system', content: sistema }]
  for (const m of mensajes) {
    if (m.rol === 'usuario') salida.push({ role: 'user', content: m.texto })
    else if (m.rol === 'asistente') {
      salida.push({
        role: 'assistant',
        content: m.texto || null,
        ...(m.llamadas?.length
          ? {
              tool_calls: m.llamadas.map((l) => ({
                id: l.id,
                type: 'function',
                function: { name: l.nombre, arguments: JSON.stringify(l.argumentos ?? {}) },
              })),
            }
          : {}),
      })
    } else {
      for (const r of m.resultados) salida.push({ role: 'tool', tool_call_id: r.id, content: r.contenido })
    }
  }
  return salida
}

export function crearOpenAiCompatible(entrada: EntradaCadena, fetchFn: typeof fetch = fetch): ProveedorLLM {
  const base = entrada.baseUrl ?? 'https://api.openai.com/v1'
  // OpenAI pide `max_completion_tokens` en sus modelos nuevos; el resto, `max_tokens`.
  const campoTope = new URL(base).hostname === 'api.openai.com' ? 'max_completion_tokens' : 'max_tokens'
  return {
    id: entrada.id,
    modelo: entrada.modelo,
    precioEntradaUsdMtok: entrada.precioEntradaUsdMtok,
    precioSalidaUsdMtok: entrada.precioSalidaUsdMtok,
    async responder(p: PeticionLLM): Promise<RespuestaLLM> {
      let r: Response
      try {
        r = await fetchFn(`${base}/chat/completions`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${entrada.clave}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: entrada.modelo,
            [campoTope]: p.maxTokens,
            messages: aMensajes(p.sistema, p.mensajes),
            ...(p.herramientas.length
              ? {
                  tools: p.herramientas.map((h) => ({
                    type: 'function',
                    function: { name: h.nombre, description: h.descripcion, parameters: h.esquema },
                  })),
                }
              : {}),
          }),
          signal: AbortSignal.timeout(p.tiempoMaxMs),
        })
      } catch (e) {
        const tiempo = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')
        throw new ErrorLLM(tiempo ? 'tiempo' : 'servidor', tiempo ? 'El proveedor no respondió a tiempo.' : 'No se pudo conectar con el proveedor.')
      }
      if (!r.ok) {
        const tipo = r.status === 429 ? 'limite' : r.status === 401 || r.status === 403 || r.status === 402 ? 'autenticacion' : r.status >= 500 ? 'servidor' : 'otro'
        throw new ErrorLLM(tipo, `El proveedor respondió ${r.status}.`)
      }
      const p2 = respuestaSchema.safeParse(await r.json().catch(() => null))
      if (!p2.success) throw new ErrorLLM('salida_invalida', 'La respuesta del proveedor no tiene el formato esperado.')
      const eleccion = p2.data.choices[0]!
      if (eleccion.finish_reason === 'content_filter') throw new ErrorLLM('rechazo', 'El proveedor filtró la respuesta.')
      const llamadas = (eleccion.message.tool_calls ?? []).map((t) => {
        let argumentos: unknown
        try {
          argumentos = JSON.parse(t.function.arguments || '{}')
        } catch {
          throw new ErrorLLM('salida_invalida', 'El proveedor mandó argumentos que no son JSON.')
        }
        return { id: t.id, nombre: t.function.name, argumentos }
      })
      const u = p2.data.usage
      return {
        texto: (eleccion.message.content ?? '').trim(),
        llamadas,
        tokens: {
          entrada: Math.max(0, (u?.prompt_tokens ?? 0) - (u?.prompt_tokens_details?.cached_tokens ?? 0)),
          salida: u?.completion_tokens ?? 0,
          cache: u?.prompt_tokens_details?.cached_tokens ?? 0,
        },
        motivoFin: llamadas.length ? 'herramientas' : eleccion.finish_reason === 'length' ? 'tope' : 'fin',
      }
    },
  }
}
