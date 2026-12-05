import type { Conversacion, MensajeEnviado } from '@fixer/data'
import {
  accesoChat,
  contarNoLeidos,
  marcarLeidos as marcarLeidosDominio,
  mensajesVencidos,
  mensajesVisibles,
  nombreEnChat,
  prepararMensaje,
  rolChat,
  sincronizarChat,
  type Actor,
  type Mensaje,
  type NoLeidosChat,
  type Solicitud,
} from '@fixer/domain'
import { and, asc, eq, gt, inArray, sql } from 'drizzle-orm'
import type { Ejecutor } from '../db/conexion'
import { chats, clientes, mensajes, proveedores, solicitudes, usuarios } from '../db/esquema'
import { falla, ok, registrarEvento, type Dependencias, type Resultado } from './base'

/**
 * Chat del servicio. Las reglas (quién lo ve, cuándo se abre y se cierra, ocultar teléfonos y
 * enlaces, límite por minuto, retención) son del dominio; aquí solo se lee y se guarda.
 * Los mensajes NO van a la bitácora: solo «se abrió», «cambió la persona», «se cerró» y
 * «se borraron N mensajes».
 */

const NO_ENCONTRADA = falla('NO_ENCONTRADA', 'No encontramos el servicio.')

const SISTEMA: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' }

async function leerSolicitud(db: Ejecutor, id: string, bloquear = false) {
  const q = db.select({ datos: solicitudes.datos }).from(solicitudes).where(eq(solicitudes.id, id))
  const [f] = bloquear ? await q.for('update') : await q
  return f?.datos ?? null
}

async function mensajesDe(db: Ejecutor, solicitudId: string): Promise<Mensaje[]> {
  const filas = await db
    .select({ datos: mensajes.datos })
    .from(mensajes)
    .where(eq(mensajes.solicitudId, solicitudId))
    .orderBy(asc(mensajes.enviadoEn))
  return filas.map((f) => f.datos)
}

/**
 * Pone al día el registro del chat de una solicitud: eventos de apertura, reasignación y cierre
 * (`sincronizarChat`), y borra los mensajes que pasaron la retención (`mensajesVencidos`).
 * Corre en la transacción de quien llama, con la solicitud ya leída.
 */
export async function chatAlDia(tx: Ejecutor, deps: Dependencias, s: Solicitud): Promise<boolean> {
  const ahora = deps.reloj()
  // Dos lecturas a la vez no deben registrar dos veces el mismo evento.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`chat:${s.id}`}))`)
  const [previo] = await tx.select().from(chats).where(eq(chats.solicitudId, s.id))
  const r = sincronizarChat(
    s,
    previo ? { estado: previo.estado, proveedorId: previo.proveedorId } : undefined,
    ahora,
    deps.fixo,
  )
  let cambio = false
  if (
    !previo ||
    previo.estado !== r.registro.estado ||
    previo.proveedorId !== r.registro.proveedorId
  ) {
    await tx
      .insert(chats)
      .values({ solicitudId: s.id, ...r.registro })
      .onConflictDoUpdate({ target: chats.solicitudId, set: r.registro })
    cambio = true
  }
  for (const ev of r.eventos) await registrarEvento(tx, deps.generarId(), ev)

  if (mensajesVencidos(s, ahora, deps.fixo)) {
    const borrados = await tx
      .delete(mensajes)
      .where(eq(mensajes.solicitudId, s.id))
      .returning({ id: mensajes.id })
    if (borrados.length) {
      await registrarEvento(tx, deps.generarId(), {
        en: ahora,
        actor: SISTEMA,
        accion: 'chat_mensajes_borrados',
        entidad: 'solicitud',
        entidadId: s.id,
        antes: null,
        despues: { cantidad: borrados.length, retencionDias: deps.fixo.chat.retencionDias },
      })
      cambio = true
    }
  }
  return cambio || r.eventos.length > 0
}

/**
 * Al leer: cierra por plazo los chats abiertos y borra los mensajes vencidos, como el mock.
 * Solo mira los chats abiertos y las solicitudes que todavía tienen mensajes.
 */
export async function chatsAlDia(deps: Dependencias): Promise<Solicitud[]> {
  const db = deps.conexion.db
  const ahora = deps.reloj()
  const candidatos = await db
    .select({ datos: solicitudes.datos, estado: chats.estado, proveedorId: chats.proveedorId })
    .from(chats)
    .innerJoin(solicitudes, eq(solicitudes.id, chats.solicitudId))
    .where(
      sql`${chats.estado} = 'abierto' or exists (select 1 from ${mensajes} where ${mensajes.solicitudId} = ${chats.solicitudId})`,
    )
  // Solo se abre una transacción si de verdad hay algo que registrar o borrar.
  const pendientes = candidatos.filter((c) => {
    const r = sincronizarChat(
      c.datos,
      { estado: c.estado, proveedorId: c.proveedorId },
      ahora,
      deps.fixo,
    )
    return (
      r.eventos.length > 0 ||
      r.registro.estado !== c.estado ||
      r.registro.proveedorId !== c.proveedorId ||
      mensajesVencidos(c.datos, ahora, deps.fixo)
    )
  })
  const cambiaron: Solicitud[] = []
  for (const { datos } of pendientes) {
    const id = datos.id
    const hubo = await db.transaction(async (tx) => {
      const s = await leerSolicitud(tx, id, true)
      return s ? chatAlDia(tx, deps, s) : false
    })
    if (hubo) cambiaron.push(datos)
  }
  return cambiaron
}

/** Nombre completo de la cuenta que escribe; en el chat queda solo el de pila. */
async function nombreDeCuenta(db: Ejecutor, actor: Actor): Promise<string> {
  const tabla =
    actor.tipo === 'cliente' ? clientes : actor.tipo === 'proveedor' ? proveedores : usuarios
  const [f] = await db.select({ nombre: tabla.nombre }).from(tabla).where(eq(tabla.id, actor.id))
  return f?.nombre ?? actor.nombre
}

async function participantes(db: Ejecutor, s: Solicitud): Promise<Conversacion['participantes']> {
  const [c] = await db
    .select({ nombre: clientes.nombre })
    .from(clientes)
    .where(eq(clientes.id, s.clienteId))
  const [p] = s.proveedorId
    ? await db
        .select({ nombre: proveedores.nombre })
        .from(proveedores)
        .where(eq(proveedores.id, s.proveedorId))
    : []
  return {
    cliente: nombreEnChat(c?.nombre ?? 'Cliente'),
    personal: p ? nombreEnChat(p.nombre) : null,
  }
}

export async function listarMensajes(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
): Promise<Resultado<Conversacion>> {
  return deps.conexion.db.transaction(async (tx) => {
    const s = await leerSolicitud(tx, solicitudId, true)
    if (!s) return NO_ENCONTRADA
    const acceso = accesoChat(s, actor, deps.reloj(), deps.fixo)
    if (!acceso.ok) return acceso
    await chatAlDia(tx, deps, s)
    const { rol, situacion, puedeEscribir } = acceso.valor
    return ok({
      solicitudId,
      rol,
      situacion,
      puedeEscribir,
      participantes: await participantes(tx, s),
      mensajes: mensajesVisibles(await mensajesDe(tx, solicitudId), s, rol, actor.id),
    })
  })
}

export async function enviarMensaje(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
  entrada: unknown,
): Promise<Resultado<MensajeEnviado & { solicitud: Solicitud }>> {
  const texto = (entrada as { texto?: unknown } | null)?.texto
  if (typeof texto !== 'string' || texto.length > 10_000) {
    return falla('DATOS_INVALIDOS', 'Escribe un mensaje.', { texto: 'Escribe un mensaje.' })
  }
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const s = await leerSolicitud(tx, solicitudId, true)
    if (!s) return NO_ENCONTRADA
    await chatAlDia(tx, deps, s)
    // El límite por minuto es por autor, en todos sus chats: basta con lo del último minuto.
    const desde = new Date(new Date(ahora).getTime() - 60_000).toISOString()
    const recientes = await tx
      .select({ datos: mensajes.datos })
      .from(mensajes)
      .where(
        and(gt(mensajes.enviadoEn, desde), sql`${mensajes.datos}->'autor'->>'id' = ${actor.id}`),
      )
    const r = prepararMensaje(texto, {
      solicitud: s,
      actor,
      nombreAutor: await nombreDeCuenta(tx, actor),
      ahora,
      config: deps.fixo,
      mensajes: recientes.map((f) => f.datos),
      id: deps.generarId(),
    })
    if (!r.ok) return r
    const m = r.valor.mensaje
    await tx.insert(mensajes).values({
      id: m.id,
      solicitudId,
      proveedorId: m.proveedorId,
      enviadoEn: m.enviadoEn,
      datos: m,
    })
    return ok({ ...r.valor, solicitud: s })
  })
}

export async function marcarLeidos(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
): Promise<{ cambiaron: number; solicitud: Solicitud | null }> {
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const s = await leerSolicitud(tx, solicitudId, true)
    if (!s) return { cambiaron: 0, solicitud: null }
    const acceso = accesoChat(s, actor, ahora, deps.fixo)
    if (!acceso.ok) return { cambiaron: 0, solicitud: null }
    const antes = await mensajesDe(tx, solicitudId)
    const r = marcarLeidosDominio(antes, s, acceso.valor.rol, actor.id, ahora)
    if (!r.cambiaron) return { cambiaron: 0, solicitud: s }
    const previos = new Map(antes.map((m) => [m.id, JSON.stringify(m.leidoPor)]))
    for (const m of r.mensajes) {
      if (previos.get(m.id) !== JSON.stringify(m.leidoPor))
        await tx.update(mensajes).set({ datos: m }).where(eq(mensajes.id, m.id))
    }
    return { cambiaron: r.cambiaron, solicitud: s }
  })
}

/** Sin leer en todas sus solicitudes (el personal, solo las que tiene asignadas ahora). */
export async function noLeidos(deps: Dependencias, actor: Actor): Promise<NoLeidosChat> {
  const rol = rolChat(actor.tipo)
  if (!rol) return { total: 0, porSolicitud: {} }
  const db = deps.conexion.db
  const propias = await db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(
      rol === 'cliente'
        ? eq(solicitudes.clienteId, actor.id)
        : rol === 'personal'
          ? eq(solicitudes.proveedorId, actor.id)
          : sql`exists (select 1 from ${mensajes} where ${mensajes.solicitudId} = ${solicitudes.id})`,
    )
  const lista = propias.map((f) => f.datos)
  if (!lista.length) return { total: 0, porSolicitud: {} }
  const filas = await db
    .select({ datos: mensajes.datos })
    .from(mensajes)
    .where(
      inArray(
        mensajes.solicitudId,
        lista.map((s) => s.id),
      ),
    )
  return contarNoLeidos(
    filas.map((f) => f.datos),
    lista,
    actor,
  )
}
