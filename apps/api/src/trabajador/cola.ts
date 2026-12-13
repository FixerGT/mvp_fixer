import { and, asc, eq, isNull, lte, or } from 'drizzle-orm'
import { avisos, clientes, proveedores } from '../db/esquema'
import type { Dependencias } from '../servicios/base'

/**
 * Cola de avisos (outbox). Un aviso nace `pendiente` en la misma transacción que el cambio que lo
 * provoca; el trabajador lo envía fuera de la transacción. Si falla, se reintenta a 1, 5, 30 y 120
 * minutos y al 5.º intento queda en `fallo`. Con la bandeja (WhatsApp simulado) los avisos nacen
 * `bandeja` y esta cola no los toca.
 */

export const MINUTOS_REINTENTO = [1, 5, 30, 120] as const
export const MAX_INTENTOS = MINUTOS_REINTENTO.length + 1

/** Cuándo reintentar tras fallar el intento número `intentosHechos`. null = ya no se reintenta. */
export function proximoIntento(intentosHechos: number, ahora: string): string | null {
  const minutos = MINUTOS_REINTENTO[intentosHechos - 1]
  return minutos == null ? null : new Date(Date.parse(ahora) + minutos * 60_000).toISOString()
}

export type ResultadoEnvio = { ok: true; referencia: string | null } | { ok: false; error: string }

/** Un canal real (WhatsApp Cloud API). El mensaje lleva el teléfono real: solo existe en memoria. */
export interface EnviadorAvisos {
  enviar(mensaje: { id: string; tipo: string; telefono: string; texto: string; enlace: string | null }): Promise<ResultadoEnvio>
}

/** Sin canal real: nada que enviar. */
export const enviadorNulo: EnviadorAvisos = {
  async enviar() {
    return { ok: false, error: 'No hay canal de envío configurado.' }
  },
}

export interface ResumenCola {
  enviados: number
  reintentos: number
  fallidos: number
}

export async function procesarCola(deps: Dependencias, enviador: EnviadorAvisos, limite = 50): Promise<ResumenCola> {
  const ahora = deps.reloj()
  const db = deps.conexion.db
  const resumen: ResumenCola = { enviados: 0, reintentos: 0, fallidos: 0 }
  const pendientes = await db
    .select()
    .from(avisos)
    .where(and(eq(avisos.estado, 'pendiente'), or(isNull(avisos.proximoIntentoEn), lte(avisos.proximoIntentoEn, ahora))))
    .orderBy(asc(avisos.secuencia))
    .limit(limite)
  for (const a of pendientes) {
    const telefono = await telefonoReal(deps, a.destinoTipo, a.destinoId)
    let r: ResultadoEnvio
    try {
      r = telefono
        ? await enviador.enviar({ id: a.id, tipo: a.tipo, telefono, texto: a.texto, enlace: a.enlace })
        : { ok: false, error: 'La cuenta ya no tiene teléfono.' }
    } catch (e) {
      r = { ok: false, error: e instanceof Error ? e.message.slice(0, 200) : 'Error al enviar.' }
    }
    if (r.ok) {
      await db.update(avisos).set({ estado: 'enviado', intentos: a.intentos + 1, proximoIntentoEn: null, ultimoError: null, wamid: r.referencia, estadoEntrega: r.referencia ? 'sent' : null }).where(eq(avisos.id, a.id))
      resumen.enviados++
      continue
    }
    const intentos = a.intentos + 1
    const siguiente = proximoIntento(intentos, ahora)
    await db
      .update(avisos)
      .set(siguiente ? { intentos, proximoIntentoEn: siguiente, ultimoError: r.error } : { estado: 'fallo', intentos, proximoIntentoEn: null, ultimoError: r.error })
      .where(eq(avisos.id, a.id))
    if (siguiente) resumen.reintentos++
    else resumen.fallidos++
  }
  return resumen
}

async function telefonoReal(deps: Dependencias, tipo: string, id: string | null): Promise<string> {
  if (!id) return ''
  const db = deps.conexion.db
  if (tipo === 'cliente') {
    const [c] = await db.select({ t: clientes.telefono }).from(clientes).where(eq(clientes.id, id))
    return c?.t ?? ''
  }
  if (tipo === 'proveedor') {
    const [p] = await db.select({ t: proveedores.telefono }).from(proveedores).where(eq(proveedores.id, id))
    return p?.t ?? ''
  }
  return ''
}
