import {
  telefonoOcultoAviso,
  type Actor,
  type AvisoEnBandeja,
  type AvisoNuevo,
} from '@fixer/domain'
import { desc, eq } from 'drizzle-orm'
import type { Ejecutor } from '../db/conexion'
import { avisos, clientes, proveedores } from '../db/esquema'
import { esEquipo, type Dependencias } from './base'

/**
 * Avisos a clientes y personal (código de acceso, cotización lista, persona asignada, va en
 * camino, «¿todo bien?»). Qué aviso sale y qué dice lo decide el dominio (`avisosDeAccion`,
 * `avisoCodigoAcceso`); aquí solo se entregan.
 *
 * Hoy hay un solo canal: la bandeja de salida (WhatsApp simulado). Los avisos se guardan en la
 * base con el teléfono oculto y el equipo los ve en el panel. Cuando haya cuenta de WhatsApp
 * Business, `notificadorWhatsApp` cumple la misma interfaz: busca el teléfono real al enviar y
 * marca el aviso como `enviado` o `fallo`.
 */
export interface Notificador {
  readonly canal: 'bandeja' | 'whatsapp'
  /**
   * Guarda (y, si el canal lo hace, envía) los avisos. Corre dentro de la misma transacción que
   * el cambio que los provoca: si el cambio no se guarda, el aviso tampoco.
   */
  enviar(
    db: Ejecutor,
    lista: readonly AvisoNuevo[],
    ctx: { ahora: string; generarId: () => string },
  ): Promise<void>
}

/** Cuántos avisos muestra el panel. */
export const MAX_AVISOS_PANEL = 200

async function telefonoDe(db: Ejecutor, a: AvisoNuevo): Promise<string> {
  const d = a.destino
  if (d.tipo === 'telefono') return d.telefono
  if (d.tipo === 'cliente') {
    const [c] = await db
      .select({ telefono: clientes.telefono })
      .from(clientes)
      .where(eq(clientes.id, d.id))
    return c?.telefono ?? ''
  }
  const [p] = await db
    .select({ telefono: proveedores.telefono })
    .from(proveedores)
    .where(eq(proveedores.id, d.id))
  return p?.telefono ?? ''
}

/** Bandeja de salida: se guardan sin salir. Solo queda el teléfono oculto. */
export function notificadorBandeja(): Notificador {
  return {
    canal: 'bandeja',
    async enviar(db, lista, ctx) {
      for (const a of lista) {
        await db.insert(avisos).values({
          id: ctx.generarId(),
          creadoEn: ctx.ahora,
          tipo: a.tipo,
          canal: 'whatsapp',
          estado: 'bandeja',
          destinoTipo: a.destino.tipo,
          destinoId: a.destino.tipo === 'telefono' ? null : a.destino.id,
          telefonoOculto: telefonoOcultoAviso(await telefonoDe(db, a)),
          solicitudId: a.solicitudId,
          texto: a.texto,
          enlace: a.enlace,
        })
      }
    },
  }
}

/**
 * Envío por WhatsApp Cloud API con outbox: el aviso nace `pendiente` en la misma transacción que
 * el cambio que lo provoca, y el trabajador lo entrega fuera de ella (con reintentos a 1, 5, 30 y
 * 120 minutos). Si el cambio no se guarda, el aviso tampoco.
 */
export function notificadorWhatsApp(): Notificador {
  return {
    canal: 'whatsapp',
    async enviar(db, lista, ctx) {
      for (const a of lista) {
        await db.insert(avisos).values({
          id: ctx.generarId(),
          creadoEn: ctx.ahora,
          tipo: a.tipo,
          canal: 'whatsapp',
          estado: 'pendiente',
          destinoTipo: a.destino.tipo,
          destinoId: a.destino.tipo === 'telefono' ? null : a.destino.id,
          telefonoOculto: telefonoOcultoAviso(await telefonoDe(db, a)),
          solicitudId: a.solicitudId,
          texto: a.texto,
          enlace: a.enlace,
        })
      }
    },
  }
}

/** Avisos más recientes primero. Solo nuestro equipo. */
export async function listarBandejaAvisos(deps: Dependencias, actor: Actor): Promise<AvisoEnBandeja[]> {
  if (!esEquipo(actor)) return []
  const filas = await deps.conexion.db
    .select()
    .from(avisos)
    .orderBy(desc(avisos.secuencia))
    .limit(MAX_AVISOS_PANEL)
  return filas.map(avisoDeFila)
}

export function avisoDeFila(f: typeof avisos.$inferSelect): AvisoEnBandeja {
  return {
    id: f.id,
    creadoEn: f.creadoEn,
    tipo: f.tipo,
    canal: f.canal,
    estado: f.estado,
    destino: { tipo: f.destinoTipo, id: f.destinoId, telefono: f.telefonoOculto },
    solicitudId: f.solicitudId,
    texto: f.texto,
    enlace: f.enlace,
  }
}
