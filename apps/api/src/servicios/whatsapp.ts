import type { EntradaWhatsapp, EstadoEntradaWhatsapp } from '@fixer/data'
import {
  REGLAS_RETO,
  evaluarMensajeReto,
  extraerFrase,
  enlaceWaMe,
  generarFrase,
  puedePedirReto,
  esTelefonoGT,
  normalizarTelefono,
  venceEnReto,
  type RetoWhatsapp,
} from '@fixer/domain'
import { and, asc, eq, gte, isNull, sql } from 'drizzle-orm'
import { randomInt } from 'node:crypto'
import { z } from 'zod'
import { hashFrase, hashToken, tokenAleatorio } from '../acceso/secretos'
import { avisos, retosWhatsapp, waContactos, waEntrantes } from '../db/esquema'
import { atender, telefonoDeWaId } from '../sofia/servicio'
import { leerPayload, type MensajeEntrante } from '../whatsapp/payload'
import { camposDeError, falla, ok, type Dependencias, type Resultado } from './base'
import { resolverAcceso, type SesionNueva } from './acceso'

/**
 * WhatsApp: el webhook guarda lo que llega (sin duplicar), el trabajador lo procesa en orden y
 * cada mensaje es una frase de entrada o una conversación con Sofía. También lleva el reto de
 * «Entrar con WhatsApp»: la persona nos escribe una frase desde su número y eso prueba que es suyo.
 */

// ───────────── Webhook ─────────────

/** Guarda los mensajes nuevos y anota cómo va la entrega de los avisos que enviamos. */
export async function registrarWebhook(deps: Dependencias, crudo: unknown): Promise<{ nuevos: number }> {
  const { mensajes, estados } = leerPayload(crudo)
  const db = deps.conexion.db
  const ahora = deps.reloj()
  let nuevos = 0
  for (const m of mensajes) {
    const insertado = await db
      .insert(waEntrantes)
      .values({ wamid: m.wamid, waId: m.waId, tipo: m.tipo, texto: m.texto, recibidoEn: ahora })
      .onConflictDoNothing()
      .returning({ wamid: waEntrantes.wamid })
    // Meta repite entregas: solo un mensaje nuevo abre la ventana de 24 horas.
    if (!insertado.length) continue
    nuevos++
    await db
      .insert(waContactos)
      .values({ waId: m.waId, ultimoEntranteEn: ahora, nombrePerfil: m.nombrePerfil, creadoEn: ahora })
      .onConflictDoUpdate({ target: waContactos.waId, set: { ultimoEntranteEn: ahora, nombrePerfil: m.nombrePerfil } })
  }
  for (const s of estados) {
    // Meta puede mandar «enviado» después de «entregado» o «leído»: el estado solo avanza.
    const [previo] = await db.select({ estado: avisos.estadoEntrega }).from(avisos).where(eq(avisos.wamid, s.wamid))
    if (previo && s.estado !== 'failed' && (ORDEN_ENTREGA[previo.estado ?? ''] ?? 0) >= (ORDEN_ENTREGA[s.estado] ?? 0)) continue
    const cambios = s.estado === 'failed' ? { estadoEntrega: 'failed', estado: 'fallo' as const, ultimoError: s.error ?? 'WhatsApp no pudo entregarlo.' } : { estadoEntrega: s.estado }
    await db.update(avisos).set(cambios).where(eq(avisos.wamid, s.wamid))
  }
  return { nuevos }
}

const ORDEN_ENTREGA: Record<string, number> = { sent: 1, delivered: 2, read: 3 }

/** Procesa los mensajes pendientes en el orden en que llegaron. Un fallo se anota y no frena a los demás. */
export async function procesarEntrantes(deps: Dependencias, limite = 50): Promise<{ procesados: number; errores: number }> {
  const db = deps.conexion.db
  const pendientes = await db
    .select()
    .from(waEntrantes)
    .where(and(isNull(waEntrantes.procesadoEn), isNull(waEntrantes.error)))
    .orderBy(asc(waEntrantes.recibidoEn), asc(waEntrantes.wamid))
    .limit(limite)
  let procesados = 0
  let errores = 0
  for (const e of pendientes) {
    const m: MensajeEntrante = { wamid: e.wamid, waId: e.waId, tipo: e.tipo, texto: e.texto, nombrePerfil: null }
    try {
      deps.whatsapp?.marcarLeido(e.wamid).catch(() => undefined)
      if (!(await cumplirReto(deps, m))) await atender(deps, m)
      await db.update(waEntrantes).set({ procesadoEn: deps.reloj() }).where(eq(waEntrantes.wamid, e.wamid))
      procesados++
    } catch (err) {
      errores++
      await db
        .update(waEntrantes)
        .set({ procesadoEn: deps.reloj(), error: (err instanceof Error ? err.message : 'error').slice(0, 200) })
        .where(eq(waEntrantes.wamid, e.wamid))
    }
  }
  return { procesados, errores }
}

// ───────────── Entrar con WhatsApp ─────────────

const iniciarSchema = z.object({
  tipo: z.enum(['cliente', 'proveedor', 'equipo']),
  telefono: z.string().transform(normalizarTelefono).refine(esTelefonoGT, 'Escribe un teléfono de Guatemala de 8 dígitos.'),
})

/**
 * Pide un reto. Responde lo mismo exista o no la cuenta: no revela qué teléfonos tienen cuenta.
 */
export async function iniciarReto(deps: Dependencias, input: unknown): Promise<Resultado<EntradaWhatsapp>> {
  const meta = deps.config.whatsapp
  if (!meta) return falla('NO_IMPLEMENTADO', 'Entrar con WhatsApp todavía no está disponible.')
  const p = iniciarSchema.safeParse(input)
  if (!p.success) return falla('DATOS_INVALIDOS', 'Revisa el teléfono.', camposDeError(p.error))
  const { tipo, telefono } = p.data
  const ahora = deps.reloj()
  const db = deps.conexion.db
  const hace1h = new Date(Date.parse(ahora) - 3_600_000).toISOString()
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(retosWhatsapp)
    .where(and(eq(retosWhatsapp.telefono, telefono), gte(retosWhatsapp.creadoEn, hace1h)))
  if (!puedePedirReto(r?.n ?? 0)) {
    return falla('DEMASIADOS_CODIGOS', 'Pediste muchos accesos. Espera una hora e intenta de nuevo.')
  }
  const frase = generarFrase((n) => randomInt(0, n))
  const reclamo = tokenAleatorio()
  const reto: RetoWhatsapp = {
    id: deps.generarId(),
    telefono,
    tipo,
    hashFrase: hashFrase(deps.config.pepper, frase),
    creadoEn: ahora,
    venceEn: venceEnReto(ahora),
    cumplidoEn: null,
  }
  await db.insert(retosWhatsapp).values({ ...reto, hashReclamo: hashToken(reclamo) })
  return ok({ retoId: reto.id, reclamo, enlace: enlaceWaMe(meta.numeroOficial, frase), venceEn: reto.venceEn })
}

/** Llega un mensaje con una frase: si es de un reto vigente y viene del mismo número, lo cumple. */
export async function cumplirReto(deps: Dependencias, m: MensajeEntrante): Promise<boolean> {
  const frase = m.texto ? extraerFrase(m.texto) : null
  if (!frase) return false
  const db = deps.conexion.db
  const hash = hashFrase(deps.config.pepper, frase)
  const [fila] = await db.select().from(retosWhatsapp).where(eq(retosWhatsapp.hashFrase, hash))
  if (!fila) return false // no es de ningún reto: sigue como mensaje normal
  const ahora = deps.reloj()
  const reto: RetoWhatsapp = { ...fila }
  const r = evaluarMensajeReto(reto, { telefonoRemitente: telefonoDeWaId(m.waId), hashFrase: hash, ahora })
  if (r.ok) {
    await db.update(retosWhatsapp).set({ cumplidoEn: ahora }).where(and(eq(retosWhatsapp.id, fila.id), isNull(retosWhatsapp.cumplidoEn)))
    await deps.whatsapp?.enviarTexto(m.waId, 'Listo. Ya puede volver a Fixer: su sesión se abre sola.')
  } else if (r.motivo === 'otro_numero') {
    // Alguien reenvió la frase de otra persona: se ignora y se deja constancia sin datos personales.
    deps.registro('[whatsapp] una frase de entrada llegó desde un número distinto al del reto')
  } else if (r.motivo === 'vencido') {
    await deps.whatsapp?.enviarTexto(m.waId, 'Ese código venció. Pida uno nuevo desde la pantalla de entrada.')
  }
  return true
}

const consultarSchema = z.object({
  retoId: z.string().min(1).max(64),
  reclamo: z.string().min(1).max(200),
  totp: z.string().trim().max(6).optional(),
})

/**
 * El navegador pregunta si ya escribimos la frase. Cuando se cumplió, abre la sesión (una sola
 * vez), con las mismas reglas que el código: alta de clienta nueva, segundo paso del equipo…
 */
export async function consultarReto(
  deps: Dependencias,
  input: unknown,
): Promise<Resultado<{ estado: EstadoEntradaWhatsapp; nueva: SesionNueva | null }>> {
  const p = consultarSchema.safeParse(input)
  if (!p.success) return falla('DATOS_INVALIDOS', 'Revisa los datos.', camposDeError(p.error))
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const [fila] = await tx.select().from(retosWhatsapp).where(eq(retosWhatsapp.id, p.data.retoId)).for('update')
    // Mismo mensaje si el reto no existe o el reclamo no es el suyo.
    if (!fila || fila.hashReclamo !== hashToken(p.data.reclamo)) return ok({ estado: { estado: 'vencido' as const }, nueva: null })
    if (fila.entregadoEn) return ok({ estado: { estado: 'vencido' as const }, nueva: null })
    if (!fila.cumplidoEn) {
      const vencido = Date.parse(ahora) > Date.parse(fila.venceEn)
      return ok({ estado: { estado: vencido ? ('vencido' as const) : ('pendiente' as const) }, nueva: null })
    }
    // Una vez cumplido hay otros 10 minutos para recogerlo (por si falta el segundo paso del equipo).
    if (Date.parse(ahora) > Date.parse(fila.cumplidoEn) + REGLAS_RETO.vigenciaMinutos * 60_000) {
      return ok({ estado: { estado: 'vencido' as const }, nueva: null })
    }
    const r = await resolverAcceso(deps, tx, { tipo: fila.tipo, telefono: fila.telefono, ahora, totp: p.data.totp })
    if (!r.ok) {
      // Un código del autenticador equivocado gasta el reto: no se puede adivinar con intentos
      // ilimitados durante los 10 minutos. (Sin código todavía, solo se pide y el reto sigue.)
      if (p.data.totp) await tx.update(retosWhatsapp).set({ entregadoEn: ahora }).where(eq(retosWhatsapp.id, fila.id))
      return r
    }
    await tx.update(retosWhatsapp).set({ entregadoEn: ahora }).where(eq(retosWhatsapp.id, fila.id))
    return ok({ estado: { estado: 'listo' as const, acceso: r.valor.acceso }, nueva: r.valor.nueva })
  })
}
