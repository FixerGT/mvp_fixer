import { autoservicio } from '@fixer/data/pasos'
import {
  calificacionDe,
  type Actor,
  type AvisoCliente,
  type CalificacionProveedor,
  type Solicitud,
} from '@fixer/domain'
import { and, asc, eq, inArray, or, sql } from 'drizzle-orm'
import { avisosLeidos, bitacora, solicitudes } from '../db/esquema'
import type { Ejecutor } from '../db/conexion'
import type { Dependencias } from './base'
import { cargarEstado } from './estado'
import { eventoDeFila } from './mapeo'
import { alDia } from './solicitudes'

/**
 * Autoservicio del cliente: sus avisos (salen de la bitácora; solo se guarda qué leyó cada
 * quien) y la calificación del personal. Cancelar, cambiar la fecha, calificar y la propina van
 * por `ejecutar`. Qué es un aviso y qué dice lo decide el dominio (`avisosDelCliente`).
 */

const MAX_IDS = 500

const cuentaDe = (actor: Actor): string | null =>
  actor.tipo === 'cliente' || actor.tipo === 'proveedor' ? `${actor.tipo}:${actor.id}` : null

/**
 * Lo que hace falta para armar los avisos de esta cuenta: sus solicitudes, los eventos de esas
 * solicitudes y lo que ya leyó. Del personal también cuentan los servicios que ya no le tocan
 * (el evento dice a quién se le quitó).
 */
async function estadoDeAvisos(db: Ejecutor, actor: Actor, cuenta: string) {
  const e = await cargarEstado(db)
  const propias =
    actor.tipo === 'cliente'
      ? e.solicitudes.filter((s) => s.clienteId === actor.id)
      : e.solicitudes.filter((s) => s.proveedorId === actor.id)
  const ids = propias.map((s) => s.id)
  const filas = await db
    .select()
    .from(bitacora)
    .where(
      and(
        eq(bitacora.entidad, 'solicitud'),
        actor.tipo === 'cliente'
          ? inArray(bitacora.entidadId, ids.length ? ids : [''])
          : or(
              ids.length ? inArray(bitacora.entidadId, ids) : undefined,
              sql`${bitacora.despues}->>'proveedorId' = ${actor.id}`,
              sql`${bitacora.despues}->>'proveedorAnteriorId' = ${actor.id}`,
            ),
      ),
    )
    .orderBy(asc(bitacora.secuencia))
  const idsEventos = new Set(filas.map((f) => f.entidadId))
  const leidasFilas = await db
    .select({ avisoId: avisosLeidos.avisoId })
    .from(avisosLeidos)
    .where(eq(avisosLeidos.cuenta, cuenta))
  return {
    ...e,
    solicitudes: e.solicitudes.filter((s) => idsEventos.has(s.id) || ids.includes(s.id)),
    bitacora: filas.map(eventoDeFila),
    avisosLeidos: { [cuenta]: leidasFilas.map((f) => f.avisoId) },
  }
}

/** Avisos del cliente o de la persona del personal; el equipo y quien no tiene sesión, ninguno. */
export async function listarAvisos(deps: Dependencias, actor: Actor): Promise<AvisoCliente[]> {
  const cuenta = cuentaDe(actor)
  if (!cuenta) return []
  await alDia(deps)
  const e = await estadoDeAvisos(deps.conexion.db, actor, cuenta)
  return autoservicio.avisosEn(e, actor, deps.reloj())
}

/** Marca avisos como leídos (solo los propios); `'todos'` marca los que tiene ahora. */
export async function marcarAvisosLeidos(
  deps: Dependencias,
  actor: Actor,
  ids: readonly string[] | 'todos',
): Promise<void> {
  const cuenta = cuentaDe(actor)
  if (!cuenta) return
  if (ids !== 'todos' && (ids.length > MAX_IDS || ids.some((i) => typeof i !== 'string' || i.length > 100)))
    return
  await alDia(deps)
  const ahora = deps.reloj()
  await deps.conexion.db.transaction(async (tx) => {
    const e = await estadoDeAvisos(tx, actor, cuenta)
    const despues = autoservicio.marcarAvisosLeidosEn(e, ids, actor, ahora)
    if (!despues) return
    const previos = new Set(e.avisosLeidos[cuenta])
    const nuevos = (despues.avisosLeidos?.[cuenta] ?? []).filter((id) => !previos.has(id))
    if (!nuevos.length) return
    await tx
      .insert(avisosLeidos)
      .values(nuevos.map((avisoId) => ({ cuenta, avisoId, leidoEn: ahora })))
      .onConflictDoNothing()
  })
}

/** Promedio, calificaciones y servicios de una persona (`calificacionDe`). Nunca quién calificó. */
export async function calificacionProveedor(
  deps: Dependencias,
  proveedorId: string,
): Promise<CalificacionProveedor> {
  await alDia(deps)
  const filas = await deps.conexion.db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(eq(solicitudes.proveedorId, proveedorId))
  return calificacionDe(proveedorId, filas.map((f) => f.datos as Solicitud))
}
