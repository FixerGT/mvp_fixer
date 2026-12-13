import Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it } from 'vitest'
import type { EntradaCadena } from '../../config'
import { crearAnthropic } from './anthropic'
import { CadenaAgotada, ESPERA_DISYUNTOR_MS, FALLOS_PARA_ABRIR, crearCadena } from './cadena'
import { crearOpenAiCompatible } from './openai-compatible'
import { ErrorLLM, costoMicroUsd, type PeticionLLM, type ProveedorLLM, type RespuestaLLM } from './puerto'

const PETICION: PeticionLLM = {
  sistema: 'Eres Sofía.',
  mensajes: [{ rol: 'usuario', texto: 'hola' }],
  herramientas: [{ nombre: 'cotizar', descripcion: 'Cotiza', esquema: { type: 'object', properties: {} } }],
  maxTokens: 500,
  tiempoMaxMs: 5_000,
}
const OK: RespuestaLLM = { texto: 'hola', llamadas: [], tokens: { entrada: 10, salida: 5, cache: 0 }, motivoFin: 'fin' }
const entrada = (c: Partial<EntradaCadena> = {}): EntradaCadena => ({
  id: 'p1', adaptador: 'openai-compatible', modelo: 'm', baseUrl: 'https://api.ejemplo.com/v1', clave: 'k',
  precioEntradaUsdMtok: 1, precioSalidaUsdMtok: 2, activo: true, ...c,
})

function proveedor(id: string, f: () => Promise<RespuestaLLM>): ProveedorLLM & { llamadas: number } {
  const p = { id, modelo: id, precioEntradaUsdMtok: 1, precioSalidaUsdMtok: 2, llamadas: 0, async responder() { p.llamadas++; return f() } }
  return p
}
const cae = (tipo: ErrorLLM['tipo'] = 'servidor') => async (): Promise<RespuestaLLM> => { throw new ErrorLLM(tipo, 'cae') }

describe('cadena de proveedores', () => {
  it('usa el primero si responde', async () => {
    const a = proveedor('a', async () => OK), b = proveedor('b', async () => OK)
    const r = await crearCadena([a, b]).responder(PETICION)
    expect(r.proveedor.id).toBe('a')
    expect(b.llamadas).toBe(0)
  })

  it('pasa al siguiente si el primero falla', async () => {
    const a = proveedor('a', cae('limite')), b = proveedor('b', async () => OK)
    const r = await crearCadena([a, b]).responder(PETICION)
    expect(r.proveedor.id).toBe('b')
  })

  it('si todos fallan, avisa con el motivo de cada uno', async () => {
    const c = crearCadena([proveedor('a', cae('tiempo')), proveedor('b', cae('rechazo'))])
    const e = await c.responder(PETICION).catch((x) => x)
    expect(e).toBeInstanceOf(CadenaAgotada)
    expect((e as CadenaAgotada).fallos).toEqual([{ id: 'a', tipo: 'tiempo' }, { id: 'b', tipo: 'rechazo' }])
  })

  it('una salida que no valida cuenta como fallo y se pasa al siguiente', async () => {
    const a = proveedor('a', async () => OK), b = proveedor('b', async () => ({ ...OK, texto: 'bueno' }))
    const r = await crearCadena([a, b]).responder(PETICION, (x) => (x.texto === 'hola' ? 'no sirve' : null))
    expect(r.proveedor.id).toBe('b')
  })

  it('el disyuntor aparta al proveedor tras 3 fallos y lo prueba de nuevo a los 2 minutos', async () => {
    let t = 1_000_000
    let sano = false
    const a = proveedor('a', async () => (sano ? OK : cae()()))
    const b = proveedor('b', async () => OK)
    const c = crearCadena([a, b], () => t)
    for (let i = 0; i < FALLOS_PARA_ABRIR; i++) await c.responder(PETICION)
    expect(a.llamadas).toBe(FALLOS_PARA_ABRIR)
    expect(c.estado()[0]!.abierto).toBe(true)
    await c.responder(PETICION)
    expect(a.llamadas).toBe(FALLOS_PARA_ABRIR) // no se le llamó: está apartado
    t += ESPERA_DISYUNTOR_MS + 1
    sano = true
    const r = await c.responder(PETICION)
    expect(r.proveedor.id).toBe('a') // la llamada de prueba salió bien y se cierra el disyuntor
    expect(c.estado()[0]!.abierto).toBe(false)
  })

  it('si la llamada de prueba falla, vuelve a abrirse', async () => {
    let t = 1_000_000
    const a = proveedor('a', cae()), b = proveedor('b', async () => OK)
    const c = crearCadena([a, b], () => t)
    for (let i = 0; i < FALLOS_PARA_ABRIR; i++) await c.responder(PETICION)
    t += ESPERA_DISYUNTOR_MS + 1
    await c.responder(PETICION)
    expect(a.llamadas).toBe(FALLOS_PARA_ABRIR + 1)
    expect(c.estado()[0]!.abierto).toBe(true)
  })
})

describe('adaptador openai-compatible', () => {
  const respuesta = (cuerpo: unknown, status = 200) => (async () => new Response(JSON.stringify(cuerpo), { status })) as unknown as typeof fetch

  it('lee texto y tokens, y descuenta la caché de la entrada', async () => {
    const p = crearOpenAiCompatible(entrada(), respuesta({
      choices: [{ finish_reason: 'stop', message: { content: ' Hola ' } }],
      usage: { prompt_tokens: 100, completion_tokens: 20, prompt_tokens_details: { cached_tokens: 60 } },
    }))
    expect(await p.responder(PETICION)).toMatchObject({ texto: 'Hola', motivoFin: 'fin', tokens: { entrada: 40, salida: 20, cache: 60 } })
  })

  it('lee llamadas a herramientas', async () => {
    const p = crearOpenAiCompatible(entrada(), respuesta({
      choices: [{ finish_reason: 'tool_calls', message: { content: null, tool_calls: [{ id: 'c1', function: { name: 'cotizar', arguments: '{"cuartos":2}' } }] } }],
    }))
    const r = await p.responder(PETICION)
    expect(r.motivoFin).toBe('herramientas')
    expect(r.llamadas).toEqual([{ id: 'c1', nombre: 'cotizar', argumentos: { cuartos: 2 } }])
  })

  it('argumentos que no son JSON: salida inválida', async () => {
    const p = crearOpenAiCompatible(entrada(), respuesta({
      choices: [{ message: { tool_calls: [{ id: 'c1', function: { name: 'cotizar', arguments: '{roto' } }] } }],
    }))
    await expect(p.responder(PETICION)).rejects.toMatchObject({ tipo: 'salida_invalida' })
  })

  it('traduce los errores HTTP', async () => {
    for (const [status, tipo] of [[429, 'limite'], [401, 'autenticacion'], [503, 'servidor'], [400, 'otro']] as const) {
      await expect(crearOpenAiCompatible(entrada(), respuesta({}, status)).responder(PETICION)).rejects.toMatchObject({ tipo })
    }
  })

  it('un tiempo agotado se reporta como tal', async () => {
    const lento = (async () => { throw Object.assign(new Error('x'), { name: 'TimeoutError' }) }) as unknown as typeof fetch
    await expect(crearOpenAiCompatible(entrada(), lento).responder(PETICION)).rejects.toMatchObject({ tipo: 'tiempo' })
  })

  it('el cuerpo lleva el sistema, las herramientas y el tope con el nombre que corresponde', async () => {
    let cuerpo: Record<string, unknown> = {}
    const f = (async (_u: string, init: RequestInit) => { cuerpo = JSON.parse(String(init.body)); return new Response(JSON.stringify({ choices: [{ message: { content: 'x' } }] })) }) as unknown as typeof fetch
    await crearOpenAiCompatible(entrada({ baseUrl: 'https://api.openai.com/v1' }), f).responder(PETICION)
    expect(cuerpo.max_completion_tokens).toBe(500)
    expect((cuerpo.messages as { role: string }[])[0]!.role).toBe('system')
    await crearOpenAiCompatible(entrada(), f).responder(PETICION)
    expect(cuerpo.max_tokens).toBe(500)
  })
})

describe('adaptador anthropic', () => {
  const cliente = (r: unknown | (() => never)) =>
    ({ messages: { create: async (cuerpo: unknown) => { ultimo = cuerpo; if (typeof r === 'function') return (r as () => never)(); return r } } }) as unknown as Pick<Anthropic, 'messages'>
  let ultimo: unknown

  it('guarda en caché el sistema y lee texto y tokens', async () => {
    const p = crearAnthropic(entrada({ adaptador: 'anthropic' }), cliente({
      stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hola' }],
      usage: { input_tokens: 50, output_tokens: 10, cache_read_input_tokens: 800, cache_creation_input_tokens: 0 },
    }))
    const r = await p.responder(PETICION)
    expect(r).toMatchObject({ texto: 'Hola', motivoFin: 'fin', tokens: { entrada: 50, salida: 10, cache: 800 } })
    expect((ultimo as { system: { cache_control: unknown }[] }).system[0]!.cache_control).toEqual({ type: 'ephemeral' })
  })

  it('lee tool_use y devuelve los bloques crudos para reenviarlos', async () => {
    const bloques = [{ type: 'text', text: 'Un momento' }, { type: 'tool_use', id: 't1', name: 'cotizar', input: { cuartos: 2 } }]
    const p = crearAnthropic(entrada({ adaptador: 'anthropic' }), cliente({ stop_reason: 'tool_use', content: bloques, usage: { input_tokens: 1, output_tokens: 1 } }))
    const r = await p.responder(PETICION)
    expect(r.motivoFin).toBe('herramientas')
    expect(r.llamadas).toEqual([{ id: 't1', nombre: 'cotizar', argumentos: { cuartos: 2 } }])
    // Segunda vuelta: el asistente se reenvía con sus bloques originales.
    await p.responder({ ...PETICION, mensajes: [...PETICION.mensajes, { rol: 'asistente', texto: r.texto, llamadas: r.llamadas, crudo: r.crudo }, { rol: 'herramientas', resultados: [{ id: 't1', nombre: 'cotizar', contenido: '{}' }] }] })
    const enviados = (ultimo as { messages: { role: string; content: unknown }[] }).messages
    expect(enviados[1]!.content).toEqual(bloques)
    expect((enviados[2]!.content as { type: string }[])[0]!.type).toBe('tool_result')
  })

  it('un asistente de otro proveedor se reconstruye con texto y llamadas', async () => {
    const p = crearAnthropic(entrada({ adaptador: 'anthropic' }), cliente({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }], usage: { input_tokens: 1, output_tokens: 1 } }))
    await p.responder({ ...PETICION, mensajes: [...PETICION.mensajes, { rol: 'asistente', texto: 'voy', llamadas: [{ id: 'x', nombre: 'cotizar', argumentos: {} }], crudo: { proveedor: 'otro', datos: [] } }, { rol: 'herramientas', resultados: [{ id: 'x', nombre: 'cotizar', contenido: '{}' }] }] })
    const enviados = (ultimo as { messages: { content: { type: string }[] }[] }).messages
    expect(enviados[1]!.content.map((b) => b.type)).toEqual(['text', 'tool_use'])
  })

  it('un rechazo del modelo se reporta antes de leer el contenido', async () => {
    const p = crearAnthropic(entrada({ adaptador: 'anthropic' }), cliente({ stop_reason: 'refusal', content: [{ type: 'text', text: 'algo' }], usage: { input_tokens: 1, output_tokens: 1 } }))
    await expect(p.responder(PETICION)).rejects.toMatchObject({ tipo: 'rechazo' })
  })

  it('traduce los errores del SDK', async () => {
    const h = new Headers()
    const casos: [Error, string][] = [
      [new Anthropic.RateLimitError(429, {}, 'x', h), 'limite'],
      [new Anthropic.AuthenticationError(401, {}, 'x', h), 'autenticacion'],
      [new Anthropic.InternalServerError(500, {}, 'x', h), 'servidor'],
      [new Anthropic.APIConnectionTimeoutError(), 'tiempo'],
    ]
    for (const [err, tipo] of casos) {
      const p = crearAnthropic(entrada({ adaptador: 'anthropic' }), cliente(() => { throw err }))
      await expect(p.responder(PETICION)).rejects.toMatchObject({ tipo })
    }
  })
})

describe('costo', () => {
  it('se calcula en micro-dólares con los precios por millón de tokens', () => {
    // 1,000 tokens de entrada a US$3/MTok + 500 de salida a US$15/MTok = US$0.0105 = 10,500 micro-US$
    expect(costoMicroUsd({ entrada: 1_000, salida: 500 }, { precioEntradaUsdMtok: 3, precioSalidaUsdMtok: 15 })).toBe(10_500)
  })
})
