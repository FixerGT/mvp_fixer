import type { Actor } from '@fixer/domain'
import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { clientes, sofiaConversaciones, sofiaMensajes, waContactos } from '../db/esquema'
import { telefonoDeWaId } from '../sofia/servicio'
import { ventanaAbierta } from '../whatsapp/cliente-meta'
import { z } from 'zod'
import { camposDeError, esEquipo, falla, ok, registrarEvento, type Dependencias, type Resultado } from './base'

/**
 * Bandeja de conversaciones de Sofía para el equipo: ver, tomar, responder y devolver a Sofía.
 * Solo nuestro equipo. Al equipo se le muestra el teléfono oculto, no el completo.
 */

export interface ConversacionEnLista {
  id: string
  estado: 'sofia' | 'equipo' | 'cerrada'
  tomadaPor: string | null
  motivoPase: string | null
  actualizadaEn: string
  /** Últimos 2 dígitos: lo justo para distinguir conversaciones. */
  telefonoOculto: string
  nombre: string | null
  ultimoMensaje: string
}

export interface MensajeDeConversacion {
  id: string
  rol: 'cliente' | 'sofia' | 'equipo' | 'sistema'
  texto: string
  creadoEn: string
  herramientas: { nombre: string; ok: boolean }[]
  guardas: string[]
}

export interface DetalleConversacion extends ConversacionEnLista {
  mensajes: MensajeDeConversacion[]
  /** Si se puede responder con texto libre (la persona escribió hace menos de 24 horas). */
  ventanaAbierta: boolean
}

const SIN_PERMISO = falla('SIN_PERMISO', 'Solo nuestro equipo puede ver las conversaciones.')
const NO_EXISTE = falla('NO_ENCONTRADA', 'No encontramos esa conversación.')

const oculto = (waId: string) => `••••••${telefonoDeWaId(waId).slice(-2)}`

async function nombreDe(deps: Dependencias, waId: string): Promise<string | null> {
  const tel = telefonoDeWaId(waId)
  const [c] = await deps.conexion.db.select({ nombre: clientes.nombre }).from(clientes).where(eq(clientes.telefono, tel))
  if (c) return c.nombre.split(' ')[0] ?? null
  const [w] = await deps.conexion.db.select({ n: waContactos.nombrePerfil }).from(waContactos).where(eq(waContactos.waId, waId))
  return w?.n ?? null
}

export async function listarConversaciones(deps: Dependencias, actor: Actor): Promise<Resultado<ConversacionEnLista[]>> {
  if (!esEquipo(actor)) return SIN_PERMISO
  const db = deps.conexion.db
  const filas = await db.select().from(sofiaConversaciones).orderBy(desc(sofiaConversaciones.actualizadaEn)).limit(100)
  const ids = filas.map((f) => f.id)
  const ultimos = ids.length
    ? await db.select({ c: sofiaMensajes.conversacionId, t: sofiaMensajes.texto, en: sofiaMensajes.creadoEn }).from(sofiaMensajes).where(inArray(sofiaMensajes.conversacionId, ids)).orderBy(desc(sofiaMensajes.creadoEn))
    : []
  const ultimoDe = new Map<string, string>()
  for (const u of ultimos) if (!ultimoDe.has(u.c)) ultimoDe.set(u.c, u.t)
  const lista: ConversacionEnLista[] = []
  for (const f of filas) {
    lista.push({
      id: f.id,
      estado: f.estado,
      tomadaPor: f.tomadaPor,
      motivoPase: f.motivoPase,
      actualizadaEn: f.actualizadaEn,
      telefonoOculto: oculto(f.waId),
      nombre: await nombreDe(deps, f.waId),
      ultimoMensaje: (ultimoDe.get(f.id) ?? '').slice(0, 140),
    })
  }
  // Las que esperan al equipo, primero.
  lista.sort((a, b) => Number(b.estado === 'equipo' && !b.tomadaPor) - Number(a.estado === 'equipo' && !a.tomadaPor) || b.actualizadaEn.localeCompare(a.actualizadaEn))
  return ok(lista)
}

export async function obtenerConversacion(deps: Dependencias, actor: Actor, id: string): Promise<Resultado<DetalleConversacion>> {
  if (!esEquipo(actor)) return SIN_PERMISO
  const db = deps.conexion.db
  const [f] = await db.select().from(sofiaConversaciones).where(eq(sofiaConversaciones.id, id))
  if (!f) return NO_EXISTE
  const mensajes = await db.select().from(sofiaMensajes).where(eq(sofiaMensajes.conversacionId, id)).orderBy(asc(sofiaMensajes.creadoEn)).limit(200)
  const [w] = await db.select({ u: waContactos.ultimoEntranteEn }).from(waContactos).where(eq(waContactos.waId, f.waId))
  return ok({
    id: f.id,
    estado: f.estado,
    tomadaPor: f.tomadaPor,
    motivoPase: f.motivoPase,
    actualizadaEn: f.actualizadaEn,
    telefonoOculto: oculto(f.waId),
    nombre: await nombreDe(deps, f.waId),
    ultimoMensaje: mensajes[mensajes.length - 1]?.texto.slice(0, 140) ?? '',
    ventanaAbierta: ventanaAbierta(w?.u ?? null, deps.reloj()),
    mensajes: mensajes.map((m) => ({ id: m.id, rol: m.rol, texto: m.texto, creadoEn: m.creadoEn, herramientas: m.herramientas ?? [], guardas: m.guardas ?? [] })),
  })
}

async function cambiarEstado(
  deps: Dependencias,
  actor: Actor,
  id: string,
  nuevo: { estado: 'sofia' | 'equipo' | 'cerrada'; tomadaPor: string | null },
  accion: string,
): Promise<Resultado<{ estado: string }>> {
  if (!esEquipo(actor)) return SIN_PERMISO
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const [f] = await tx.select().from(sofiaConversaciones).where(eq(sofiaConversaciones.id, id)).for('update')
    if (!f) return NO_EXISTE
    // Una conversación que ya tiene a alguien del equipo no se la quita otra persona por accidente.
    if (accion === 'tomar_conversacion' && f.tomadaPor && f.tomadaPor !== actor.id) {
      return falla('ESTADO_INVALIDO', 'Otra persona del equipo ya la tiene.')
    }
    await tx.update(sofiaConversaciones).set({ ...nuevo, motivoPase: nuevo.estado === 'sofia' ? null : f.motivoPase, actualizadaEn: ahora }).where(eq(sofiaConversaciones.id, id))
    await registrarEvento(tx, deps.generarId(), { en: ahora, actor, accion, entidad: 'conversacion', entidadId: id, antes: { estado: f.estado }, despues: { estado: nuevo.estado } })
    return ok({ estado: nuevo.estado })
  })
}

export const tomarConversacion = (deps: Dependencias, actor: Actor, id: string) =>
  cambiarEstado(deps, actor, id, { estado: 'equipo', tomadaPor: actor.id }, 'tomar_conversacion')
export const devolverASofia = (deps: Dependencias, actor: Actor, id: string) =>
  cambiarEstado(deps, actor, id, { estado: 'sofia', tomadaPor: null }, 'devolver_a_sofia')
export const cerrarConversacion = (deps: Dependencias, actor: Actor, id: string) =>
  cambiarEstado(deps, actor, id, { estado: 'cerrada', tomadaPor: null }, 'cerrar_conversacion')

const respuestaSchema = z.object({ texto: z.string().trim().min(1, 'Escribe la respuesta.').max(1_000) })

/** Responde a nombre del equipo. Fuera de las 24 horas solo sale con la plantilla de seguimiento. */
export async function responderConversacion(deps: Dependencias, actor: Actor, id: string, input: unknown): Promise<Resultado<{ enviado: true; conPlantilla: boolean }>> {
  if (!esEquipo(actor)) return SIN_PERMISO
  const p = respuestaSchema.safeParse(input)
  if (!p.success) return falla('DATOS_INVALIDOS', 'Revisa el mensaje.', camposDeError(p.error))
  const db = deps.conexion.db
  const [f] = await db.select().from(sofiaConversaciones).where(and(eq(sofiaConversaciones.id, id)))
  if (!f) return NO_EXISTE
  if (f.estado !== 'equipo' || f.tomadaPor !== actor.id) {
    return falla('ESTADO_INVALIDO', 'Primero toma la conversación para responder.')
  }
  const meta = deps.whatsapp
  if (!meta) return falla('NO_IMPLEMENTADO', 'WhatsApp no está activo en este entorno.')
  const [w] = await db.select({ u: waContactos.ultimoEntranteEn }).from(waContactos).where(eq(waContactos.waId, f.waId))
  const ahora = deps.reloj()
  const abierta = ventanaAbierta(w?.u ?? null, ahora)
  try {
    if (abierta) await meta.enviarTexto(f.waId, p.data.texto)
    else await meta.enviarPlantilla(f.waId, 'respuesta_equipo', [p.data.texto.replace(/[\r\n\t]+/g, ' ')])
  } catch {
    return falla('ERROR_SERVIDOR', 'WhatsApp no pudo enviarlo. Intenta de nuevo.')
  }
  await db.insert(sofiaMensajes).values({ id: deps.generarId(), conversacionId: id, rol: 'equipo', texto: p.data.texto, creadoEn: ahora })
  await db.update(sofiaConversaciones).set({ actualizadaEn: ahora }).where(eq(sofiaConversaciones.id, id))
  return ok({ enviado: true as const, conPlantilla: !abierta })
}
