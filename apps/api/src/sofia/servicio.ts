import {
  filtrarSalida,
  formatoFechaHora,
  hoyEnGuatemala,
  preciosPublicados,
  sanearEntrada,
  MAX_MENSAJES_POR_HORA,
  type Cliente,
} from '@fixer/domain'
import { and, desc, eq, gte, sql } from 'drizzle-orm'
import { clientes, proveedores, sofiaConversaciones, sofiaMensajes, usuarios } from '../db/esquema'
import * as bc from '../servicios/bc'
import type { Dependencias } from '../servicios/base'
import type { MensajeEntrante } from '../whatsapp/payload'
import { CadenaAgotada } from './llm/cadena'
import { costoMicroUsd, type MensajeLLM, type ResultadoHerramienta } from './llm/puerto'
import { MAX_LLAMADAS_POR_MENSAJE, definiciones, ejecutarLlamada, validarLlamada, type ContextoHerramientas } from './herramientas'
import { promptDeSistema } from './prompt'

/**
 * Atiende un mensaje de WhatsApp: identifica quién escribe, aplica las guardas de entrada, deja
 * que el modelo use las herramientas (máximo 4 llamadas por mensaje), filtra la salida y la envía.
 * Cualquier fallo del modelo termina en una persona del equipo, nunca en una respuesta inventada.
 */

export const TEXTOS = {
  respaldo: 'Déjeme confirmarlo con el equipo y le escribo en breve.',
  internos: (url: string) => `Para su trabajo use Fixer en su teléfono: ${url}`,
  imagen: 'Recibí su imagen, pero por aquí solo puedo leer texto. Un compañero del equipo la revisa y le escribe.',
  demasiados: 'Ha escrito muchos mensajes seguidos. Escríbanos de nuevo en una hora, por favor.',
  presupuesto: 'En este momento un compañero del equipo le responde. Gracias por su paciencia.',
} as const

const HISTORIAL = 20

type Identidad = { tipo: 'cliente'; cliente: Cliente } | { tipo: 'interno' } | { tipo: 'prospecto' }

/** Un teléfono de Guatemala: el `wa_id` trae el código de país (502). */
export function telefonoDeWaId(waId: string): string {
  return waId.startsWith('502') && waId.length === 11 ? waId.slice(3) : waId
}

async function identificar(deps: Dependencias, telefono: string): Promise<Identidad> {
  const db = deps.conexion.db
  const [u] = await db.select({ id: usuarios.id }).from(usuarios).where(and(eq(usuarios.telefono, telefono), eq(usuarios.activo, true)))
  if (u) return { tipo: 'interno' }
  const [p] = await db.select({ id: proveedores.id }).from(proveedores).where(and(eq(proveedores.telefono, telefono), eq(proveedores.activo, true)))
  if (p) return { tipo: 'interno' }
  const [c] = await db.select().from(clientes).where(eq(clientes.telefono, telefono))
  return c ? { tipo: 'cliente', cliente: { id: c.id, nombre: c.nombre, telefono: c.telefono, correo: c.correo ?? null } } : { tipo: 'prospecto' }
}

async function conversacionDe(deps: Dependencias, waId: string, ahora: string) {
  const db = deps.conexion.db
  const [c] = await db.select().from(sofiaConversaciones).where(eq(sofiaConversaciones.waId, waId))
  if (c) {
    // Una conversación cerrada se reabre con Sofía cuando la persona vuelve a escribir.
    if (c.estado === 'cerrada') {
      await db.update(sofiaConversaciones).set({ estado: 'sofia', tomadaPor: null, actualizadaEn: ahora }).where(eq(sofiaConversaciones.id, c.id))
      return { ...c, estado: 'sofia' as const, tomadaPor: null }
    }
    return c
  }
  const nueva = { id: deps.generarId(), waId, estado: 'sofia' as const, tomadaPor: null, motivoPase: null, creadaEn: ahora, actualizadaEn: ahora }
  await db.insert(sofiaConversaciones).values(nueva)
  return nueva
}

async function guardarMensaje(deps: Dependencias, conversacionId: string, m: Partial<typeof sofiaMensajes.$inferInsert> & { rol: 'cliente' | 'sofia' | 'equipo' | 'sistema'; texto: string }, ahora: string) {
  await deps.conexion.db.insert(sofiaMensajes).values({ id: deps.generarId(), conversacionId, creadoEn: ahora, ...m })
  await deps.conexion.db.update(sofiaConversaciones).set({ actualizadaEn: ahora }).where(eq(sofiaConversaciones.id, conversacionId))
}

async function pasarAPersona(deps: Dependencias, conversacionId: string, motivo: string, ahora: string) {
  await deps.conexion.db
    .update(sofiaConversaciones)
    .set({ estado: 'equipo', tomadaPor: null, motivoPase: motivo.slice(0, 200), actualizadaEn: ahora })
    .where(eq(sofiaConversaciones.id, conversacionId))
}

/** Gasto de hoy (hora de Guatemala) en micro-dólares. */
async function gastoDeHoy(deps: Dependencias, ahora: string): Promise<number> {
  const inicio = new Date(`${hoyEnGuatemala(new Date(ahora))}T00:00:00-06:00`).toISOString()
  const [r] = await deps.conexion.db
    .select({ total: sql<number>`coalesce(sum(${sofiaMensajes.costoMicroUsd}), 0)::int` })
    .from(sofiaMensajes)
    .where(gte(sofiaMensajes.creadoEn, inicio))
  return r?.total ?? 0
}

async function mensajesDesde(deps: Dependencias, conversacionId: string, desde: string): Promise<number> {
  const [r] = await deps.conexion.db
    .select({ n: sql<number>`count(*)::int` })
    .from(sofiaMensajes)
    .where(and(eq(sofiaMensajes.conversacionId, conversacionId), eq(sofiaMensajes.rol, 'cliente'), gte(sofiaMensajes.creadoEn, desde)))
  return r?.n ?? 0
}

/** Últimos mensajes como los ve el modelo: alternando, empezando por la persona. */
async function historial(deps: Dependencias, conversacionId: string): Promise<MensajeLLM[]> {
  const filas = await deps.conexion.db
    .select({ rol: sofiaMensajes.rol, texto: sofiaMensajes.texto })
    .from(sofiaMensajes)
    .where(eq(sofiaMensajes.conversacionId, conversacionId))
    .orderBy(desc(sofiaMensajes.creadoEn))
    .limit(HISTORIAL)
  const salida: MensajeLLM[] = []
  for (const f of filas.reverse()) {
    if (f.rol === 'sistema') continue
    const rol = f.rol === 'cliente' ? 'usuario' : 'asistente'
    const ultimo = salida[salida.length - 1]
    if (ultimo && ultimo.rol === rol) {
      ;(ultimo as { texto: string }).texto += `\n${f.texto}`
    } else if (rol === 'usuario' || salida.length) {
      salida.push({ rol, texto: f.texto } as MensajeLLM)
    }
  }
  return salida
}

export interface ResultadoAtencion {
  /** Lo que se le respondió a la persona (null si no se respondió). */
  respuesta: string | null
  motivo: 'respondida' | 'apagada' | 'en_manos_del_equipo' | 'internos' | 'imagen' | 'limite' | 'presupuesto' | 'respaldo'
}

async function responder(deps: Dependencias, waId: string, texto: string) {
  await deps.whatsapp?.enviarTexto(waId, texto)
}

export async function atender(deps: Dependencias, m: MensajeEntrante): Promise<ResultadoAtencion> {
  const cadena = deps.sofia
  if (!deps.config.sofia.activa || !cadena) return { respuesta: null, motivo: 'apagada' }
  const ahora = deps.reloj()
  const telefono = telefonoDeWaId(m.waId)
  const identidad = await identificar(deps, telefono)
  const conv = await conversacionDe(deps, m.waId, ahora)

  // Al personal y al equipo solo se les orienta: no tienen herramientas.
  if (identidad.tipo === 'interno') {
    const t = TEXTOS.internos(deps.config.sitioUrl)
    await guardarMensaje(deps, conv.id, { rol: 'cliente', texto: '(mensaje de una cuenta interna)' }, ahora)
    await guardarMensaje(deps, conv.id, { rol: 'sofia', texto: t }, ahora)
    await responder(deps, m.waId, t)
    return { respuesta: t, motivo: 'internos' }
  }

  const texto = m.texto === null ? '' : sanearEntrada(m.texto)
  // Imágenes, audios y demás: no se mandan al modelo; el equipo los ve.
  if (!texto) {
    await guardarMensaje(deps, conv.id, { rol: 'cliente', texto: `(${m.tipo} sin texto)` }, ahora)
    await pasarAPersona(deps, conv.id, `Envió ${m.tipo}`, ahora)
    await guardarMensaje(deps, conv.id, { rol: 'sofia', texto: TEXTOS.imagen }, ahora)
    await responder(deps, m.waId, TEXTOS.imagen)
    return { respuesta: TEXTOS.imagen, motivo: 'imagen' }
  }

  await guardarMensaje(deps, conv.id, { rol: 'cliente', texto }, ahora)

  // Con el equipo: Sofía calla, el panel muestra el mensaje.
  if (conv.estado === 'equipo') return { respuesta: null, motivo: 'en_manos_del_equipo' }

  // Límites por persona: por hora y por día. Se avisa una sola vez.
  const hace1h = new Date(Date.parse(ahora) - 3_600_000).toISOString()
  const enLaHora = await mensajesDesde(deps, conv.id, hace1h)
  if (enLaHora > MAX_MENSAJES_POR_HORA) {
    if (enLaHora === MAX_MENSAJES_POR_HORA + 1) {
      await guardarMensaje(deps, conv.id, { rol: 'sistema', texto: TEXTOS.demasiados }, ahora)
      await responder(deps, m.waId, TEXTOS.demasiados)
      return { respuesta: TEXTOS.demasiados, motivo: 'limite' }
    }
    return { respuesta: null, motivo: 'limite' }
  }
  const inicioDia = new Date(`${hoyEnGuatemala(new Date(ahora))}T00:00:00-06:00`).toISOString()
  if ((await mensajesDesde(deps, conv.id, inicioDia)) > deps.config.sofia.maxMensajesDiaPorContacto) {
    await pasarAPersona(deps, conv.id, 'Pasó el límite diario de mensajes', ahora)
    return { respuesta: null, motivo: 'limite' }
  }

  // Presupuesto del día: al pasarse, todo va a una persona.
  if ((await gastoDeHoy(deps, ahora)) >= deps.config.sofia.presupuestoDiarioUsd * 1_000_000) {
    await pasarAPersona(deps, conv.id, 'Se agotó el presupuesto diario de Sofía', ahora)
    await guardarMensaje(deps, conv.id, { rol: 'sistema', texto: TEXTOS.presupuesto }, ahora)
    await responder(deps, m.waId, TEXTOS.presupuesto)
    return { respuesta: TEXTOS.presupuesto, motivo: 'presupuesto' }
  }

  const tarifario = await bc.tarifarioVigente(deps)
  const ctx: ContextoHerramientas = {
    deps,
    waId: m.waId,
    telefono,
    clienteId: identidad.tipo === 'cliente' ? identidad.cliente.id : null,
    // Al modelo solo llega el nombre de pila.
    nombreDePila: identidad.tipo === 'cliente' ? (identidad.cliente.nombre.split(' ')[0] ?? null) : null,
    conversacionId: conv.id,
    ahora,
    montosAutorizados: new Set(preciosPublicados(tarifario)),
    pase: null,
  }

  const previo = (await historial(deps, conv.id)).slice(0, -1) // sin el mensaje que acabamos de guardar
  const quien = ctx.nombreDePila ? `cliente ${ctx.nombreDePila}` : 'prospecto (no tiene cuenta con este número)'
  const mensajes: MensajeLLM[] = [...previo, { rol: 'usuario', texto: `[${formatoFechaHora(ahora)}, hora de Guatemala · ${quien}]\n${texto}` }]
  const sistema = promptDeSistema(deps.config.sitioUrl, tarifario)

  let respuesta = ''
  let proveedorId: string | null = null
  let modelo: string | null = null
  const tokens = { entrada: 0, salida: 0, cache: 0 }
  let costo = 0
  const usadas: { nombre: string; ok: boolean }[] = []
  let llamadasHechas = 0
  try {
    for (let vuelta = 0; vuelta <= MAX_LLAMADAS_POR_MENSAJE + 1; vuelta++) {
      const sinHerramientas = llamadasHechas >= MAX_LLAMADAS_POR_MENSAJE
      const r = await cadena.responder(
        { sistema, mensajes, herramientas: sinHerramientas ? [] : definiciones(), maxTokens: 700, tiempoMaxMs: 20_000 },
        (x) => {
          if (sinHerramientas && x.llamadas.length) return 'Pidió herramientas cuando ya no podía.'
          return x.llamadas.map(validarLlamada).find((e) => e !== null) ?? null
        },
      )
      proveedorId = r.proveedor.id
      modelo = r.proveedor.modelo
      tokens.entrada += r.tokens.entrada
      tokens.salida += r.tokens.salida
      tokens.cache += r.tokens.cache
      costo += costoMicroUsd(r.tokens, r.proveedor)
      if (!r.llamadas.length) {
        respuesta = r.texto
        break
      }
      mensajes.push({ rol: 'asistente', texto: r.texto, llamadas: r.llamadas, crudo: r.crudo })
      const resultados: ResultadoHerramienta[] = []
      for (const l of r.llamadas) {
        if (llamadasHechas >= MAX_LLAMADAS_POR_MENSAJE) {
          resultados.push({ id: l.id, nombre: l.nombre, contenido: JSON.stringify({ ok: false, mensaje: 'Límite de consultas.' }), esError: true })
          continue
        }
        llamadasHechas++
        const res = await ejecutarLlamada(ctx, l)
        usadas.push({ nombre: l.nombre, ok: !res.esError })
        resultados.push(res)
      }
      mensajes.push({ rol: 'herramientas', resultados })
    }
  } catch (e) {
    if (!(e instanceof CadenaAgotada)) throw e
    respuesta = ''
  }

  // Salida: se filtra siempre, venga del proveedor que venga.
  const guardas: string[] = []
  let final: string = TEXTOS.respaldo
  let motivo: ResultadoAtencion['motivo'] = 'respaldo'
  if (respuesta) {
    const f = filtrarSalida(respuesta, {
      dominiosPermitidos: deps.config.dominiosPermitidos,
      telefonosPermitidos: deps.config.whatsapp ? [telefonoDeWaId(deps.config.whatsapp.numeroOficial)] : [],
      montosAutorizados: [...ctx.montosAutorizados],
      enlaceCotizar: `${deps.config.sitioUrl}/solicitar`,
    })
    guardas.push(...f.cambios)
    if (f.texto) {
      final = f.texto
      motivo = 'respondida'
    }
  }
  if (motivo === 'respaldo' && !ctx.pase) ctx.pase = { motivo: 'Sofía no pudo responder' }

  await guardarMensaje(
    deps,
    conv.id,
    {
      rol: 'sofia',
      texto: final,
      herramientas: usadas,
      proveedor: proveedorId,
      modelo,
      tokensEntrada: tokens.entrada,
      tokensSalida: tokens.salida,
      tokensCache: tokens.cache,
      costoMicroUsd: costo,
      guardas,
    },
    ahora,
  )
  if (ctx.pase) await pasarAPersona(deps, conv.id, ctx.pase.motivo, ahora)
  await responder(deps, m.waId, final)
  return { respuesta: final, motivo }
}
