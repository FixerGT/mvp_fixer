import {
  nuevaPosicion,
  posicionEnCaminoSchema,
  puedeCompartirPosicion,
  vaEnCamino,
  vistaEnCamino,
  type Actor,
  type EnCaminoVisible,
  type PosicionEnCamino,
  type Solicitud,
} from '@fixer/domain'
import { eq } from 'drizzle-orm'
import type { Ejecutor } from '../db/conexion'
import { hogaresPrivado, posicionesEnCamino, solicitudes } from '../db/esquema'
import { falla, ok, type Dependencias, type Resultado } from './base'
import { lectorDe } from './hogares'

/**
 * «Voy en camino». Solo se guarda la ÚLTIMA ubicación de quien va hacia la casa (una fila por
 * solicitud, que se reemplaza). Sin historial y sin bitácora; la fila se borra en cuanto deja de
 * ir en camino (llegó, se reasignó o se canceló). Las reglas son del dominio.
 */

async function leerSolicitud(db: Ejecutor, id: string): Promise<Solicitud | null> {
  const [f] = await db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(eq(solicitudes.id, id))
  return f?.datos ?? null
}

export async function actualizarPosicion(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
  entrada: unknown,
): Promise<Resultado<{ posicion: PosicionEnCamino; solicitud: Solicitud }>> {
  const p = posicionEnCaminoSchema.safeParse(entrada)
  if (!p.success) return falla('DATOS_INVALIDOS', 'Ubicación inválida.')
  const ahora = deps.reloj()
  const db = deps.conexion.db
  const s = await leerSolicitud(db, solicitudId)
  if (!s) return falla('NO_ENCONTRADA', 'No encontramos el servicio.')
  const permiso = puedeCompartirPosicion(s, actor, ahora)
  if (!permiso.ok) return permiso
  const posicion = nuevaPosicion(p.data, ahora)
  const fila = {
    lat: posicion.lat,
    lng: posicion.lng,
    precisionM: posicion.precisionM,
    en: posicion.en,
  }
  await db
    .insert(posicionesEnCamino)
    .values({ solicitudId, ...fila })
    .onConflictDoUpdate({ target: posicionesEnCamino.solicitudId, set: fila })
  return ok({ posicion, solicitud: s })
}

/** Lo que ve quien pregunta (null si no va en camino o no le toca verlo). */
export async function posicionEnCamino(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
): Promise<EnCaminoVisible | null> {
  const lector = lectorDe(actor)
  if (!lector) return null
  const db = deps.conexion.db
  const s = await leerSolicitud(db, solicitudId)
  if (!s) return null
  const [pos] = await db
    .select()
    .from(posicionesEnCamino)
    .where(eq(posicionesEnCamino.solicitudId, solicitudId))
  const [casa] = await db
    .select({ lat: hogaresPrivado.lat, lng: hogaresPrivado.lng })
    .from(hogaresPrivado)
    .where(eq(hogaresPrivado.hogarId, s.hogarId))
  const posicion: PosicionEnCamino | null = pos
    ? { lat: pos.lat, lng: pos.lng, precisionM: pos.precisionM, en: pos.en }
    : null
  const coordenadas =
    casa?.lat != null && casa.lng != null ? { lat: casa.lat, lng: casa.lng } : null
  return vistaEnCamino(s, posicion, lector, deps.reloj(), deps.fixo.enCamino, coordenadas)
}

/** Después de cada acción: si ya no va en camino, no queda nada de su ubicación. */
export async function borrarSiTermino(tx: Ejecutor, s: Solicitud): Promise<void> {
  if (!vaEnCamino(s)) {
    await tx.delete(posicionesEnCamino).where(eq(posicionesEnCamino.solicitudId, s.id))
  }
}
