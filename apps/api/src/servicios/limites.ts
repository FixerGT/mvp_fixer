import { createHash } from 'node:crypto'
import { lt, sql } from 'drizzle-orm'
import { limites } from '../db/esquema'
import type { Dependencias } from './base'

/**
 * Límite de peticiones por IP y por hora, además del límite por teléfono del acceso. La IP no se
 * guarda: solo un hash con el pepper del servidor, y la fila vence al terminar la hora.
 *
 * El conteo vive en la base (no en memoria) para que sirva igual con varias instancias o en
 * funciones serverless.
 */

export type TipoLimite = 'acceso' | 'publico'

const HORA_MS = 60 * 60 * 1000

export async function dentroDelLimite(
  deps: Dependencias,
  tipo: TipoLimite,
  ip: string,
): Promise<boolean> {
  const maximo =
    tipo === 'acceso' ? deps.config.limiteIp.accesoPorHora : deps.config.limiteIp.publicoPorHora
  const ahora = new Date(deps.reloj()).getTime()
  const hora = Math.floor(ahora / HORA_MS)
  const hash = createHash('sha256').update(`${deps.config.pepper}:ip:${ip}`).digest('base64url')
  const clave = `${tipo}:${hash.slice(0, 32)}:${hora}`
  const expiraEn = new Date((hora + 1) * HORA_MS).toISOString()
  const [fila] = await deps.conexion.db
    .insert(limites)
    .values({ clave, conteo: 1, expiraEn })
    .onConflictDoUpdate({ target: limites.clave, set: { conteo: sql`${limites.conteo} + 1` } })
    .returning({ conteo: limites.conteo })
  return (fila?.conteo ?? 1) <= maximo
}

/** Borra los conteos de horas que ya pasaron (tarea de retención). */
export async function limpiarLimites(deps: Dependencias): Promise<number> {
  const borrados = await deps.conexion.db
    .delete(limites)
    .where(lt(limites.expiraEn, deps.reloj()))
    .returning({ clave: limites.clave })
  return borrados.length
}
