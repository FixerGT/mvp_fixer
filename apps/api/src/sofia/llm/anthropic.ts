import Anthropic from '@anthropic-ai/sdk'
import type { EntradaCadena } from '../../config'
import { ErrorLLM, type MensajeLLM, type PeticionLLM, type ProveedorLLM, type RespuestaLLM } from './puerto'

/**
 * Adaptador de Anthropic (Messages API, SDK oficial). Guarda en caché el sistema y la base de
 * conocimiento, revisa `stop_reason` (incluido `refusal`) antes de leer el contenido y reenvía
 * los bloques tal como llegaron durante la misma vuelta de herramientas.
 */

type Cliente = Pick<Anthropic, 'messages'>

function aMensajes(mensajes: MensajeLLM[], id: string): Anthropic.MessageParam[] {
  const salida: Anthropic.MessageParam[] = []
  for (const m of mensajes) {
    if (m.rol === 'usuario') {
      salida.push({ role: 'user', content: m.texto })
    } else if (m.rol === 'asistente') {
      if (m.crudo?.proveedor === id) {
        salida.push({ role: 'assistant', content: m.crudo.datos as Anthropic.ContentBlockParam[] })
      } else {
        const bloques: Anthropic.ContentBlockParam[] = []
        if (m.texto) bloques.push({ type: 'text', text: m.texto })
        for (const l of m.llamadas ?? []) {
          bloques.push({ type: 'tool_use', id: l.id, name: l.nombre, input: (l.argumentos ?? {}) as Record<string, unknown> })
        }
        if (!bloques.length) bloques.push({ type: 'text', text: '…' })
        salida.push({ role: 'assistant', content: bloques })
      }
    } else {
      salida.push({
        role: 'user',
        content: m.resultados.map((r) => ({
          type: 'tool_result' as const,
          tool_use_id: r.id,
          content: r.contenido,
          ...(r.esError ? { is_error: true } : {}),
        })),
      })
    }
  }
  return salida
}

function aErrorLLM(e: unknown): ErrorLLM {
  if (e instanceof ErrorLLM) return e
  if (e instanceof Anthropic.APIConnectionTimeoutError || e instanceof Anthropic.RequestTimeoutError) {
    return new ErrorLLM('tiempo', 'Anthropic no respondió a tiempo.')
  }
  if (e instanceof Anthropic.RateLimitError) return new ErrorLLM('limite', 'Anthropic limitó las peticiones.')
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.PaymentRequiredError) {
    return new ErrorLLM('autenticacion', 'Anthropic rechazó la clave o la cuenta.')
  }
  if (e instanceof Anthropic.APIError) {
    return new ErrorLLM((e.status ?? 0) >= 500 ? 'servidor' : 'otro', `Anthropic respondió ${e.status ?? 'sin estado'}.`)
  }
  if (e instanceof Anthropic.APIConnectionError) return new ErrorLLM('servidor', 'No se pudo conectar con Anthropic.')
  return new ErrorLLM('otro', 'Error al llamar a Anthropic.')
}

export function crearAnthropic(entrada: EntradaCadena, cliente?: Cliente): ProveedorLLM {
  const c: Cliente = cliente ?? new Anthropic({ apiKey: entrada.clave, maxRetries: 1, ...(entrada.baseUrl ? { baseURL: entrada.baseUrl } : {}) })
  return {
    id: entrada.id,
    modelo: entrada.modelo,
    precioEntradaUsdMtok: entrada.precioEntradaUsdMtok,
    precioSalidaUsdMtok: entrada.precioSalidaUsdMtok,
    async responder(p: PeticionLLM): Promise<RespuestaLLM> {
      let r: Anthropic.Message
      try {
        r = await c.messages.create(
          {
            model: entrada.modelo,
            max_tokens: p.maxTokens,
            system: [{ type: 'text', text: p.sistema, cache_control: { type: 'ephemeral' } }],
            tools: p.herramientas.map((h) => ({
              name: h.nombre,
              description: h.descripcion,
              input_schema: h.esquema as Anthropic.Tool.InputSchema,
            })),
            messages: aMensajes(p.mensajes, entrada.id),
          },
          { timeout: p.tiempoMaxMs },
        )
      } catch (e) {
        throw aErrorLLM(e)
      }
      // Antes de leer el contenido: si el modelo se negó, no hay nada que usar.
      if (r.stop_reason === 'refusal') throw new ErrorLLM('rechazo', 'El modelo se negó a responder.')
      const texto = r.content
        .filter((b): b is Anthropic.TextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('\n')
        .trim()
      const llamadas = r.content
        .filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')
        .map((b) => ({ id: b.id, nombre: b.name, argumentos: b.input }))
      return {
        texto,
        llamadas,
        tokens: {
          entrada: r.usage.input_tokens + (r.usage.cache_creation_input_tokens ?? 0),
          salida: r.usage.output_tokens,
          cache: r.usage.cache_read_input_tokens ?? 0,
        },
        motivoFin: r.stop_reason === 'tool_use' ? 'herramientas' : r.stop_reason === 'max_tokens' ? 'tope' : 'fin',
        crudo: { proveedor: entrada.id, datos: r.content },
      }
    },
  }
}
