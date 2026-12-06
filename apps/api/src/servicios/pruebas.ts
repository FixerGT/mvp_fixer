import { asc, eq, getTableName, is, sql } from 'drizzle-orm'
import { PgTable } from 'drizzle-orm/pg-core'
import { z } from 'zod'
import { sembrar } from '../db/semilla'
import {
  bitacora,
  esquema,
  hogares,
  hogaresPrivado,
  posicionesEnCamino,
  solicitudes,
} from '../db/esquema'
import { falla, ok, type Dependencias, type Resultado } from './base'
import { eventoDeFila } from './mapeo'

/**
 * Solo para las pruebas de navegador en modo `http` (`FIXER_MODO_PRUEBAS=1`, que solo se permite
 * en desarrollo, y solo con PGlite). Hace lo mismo que las pruebas hacen con el mock en el
 * navegador: empezar de cero, mirar el estado guardado y mover el pin de la casa.
 * Nunca se monta en piloto ni en producción.
 */

function soloPglite(deps: Dependencias): Resultado<null> {
  if (!deps.config.modoPruebas || deps.config.entorno !== 'desarrollo')
    return falla('SIN_PERMISO', 'Solo en modo de pruebas.')
  if (deps.conexion.tipo !== 'pglite')
    return falla('SIN_PERMISO', 'Solo con la base local de pruebas (PGlite).')
  return ok(null)
}

/** Base vacía con la semilla, como el mock recién abierto. */
export async function reiniciarBase(deps: Dependencias): Promise<Resultado<null>> {
  const permiso = soloPglite(deps)
  if (!permiso.ok) return permiso
  const tablas = Object.values(esquema)
    .filter((t): t is Extract<typeof t, PgTable> => is(t, PgTable))
    .map((t) => sql.identifier(getTableName(t)))
  await deps.conexion.db.transaction(async (tx) => {
    // La bitácora no se deja vaciar (trigger): en pruebas, se apagan los triggers solo aquí.
    await tx.execute(sql`set local session_replication_role = replica`)
    await tx.execute(sql`truncate table ${sql.join(tablas, sql`, `)} restart identity cascade`)
    await tx.execute(sql`alter sequence solicitud_codigo_seq restart with 1`)
    await sembrar(tx, { adminTelefono: deps.config.adminTelefono })
  })
  return ok(null)
}

/** El estado guardado, con la forma del mock (`fixer-demo-v3`), para las comprobaciones. */
export async function estadoCrudo(deps: Dependencias) {
  if (!soloPglite(deps).ok) return null
  const db = deps.conexion.db
  const lista = await db.select().from(solicitudes).orderBy(asc(solicitudes.creadaEn))
  const pos = await db.select().from(posicionesEnCamino)
  const eventos = await db.select().from(bitacora).orderBy(asc(bitacora.secuencia))
  return {
    solicitudes: lista.map((f) => f.datos),
    posicionesEnCamino: Object.fromEntries(
      pos.map((p) => [
        p.solicitudId,
        { lat: p.lat, lng: p.lng, precisionM: p.precisionM, en: p.en },
      ]),
    ),
    bitacora: eventos.map(eventoDeFila),
  }
}

const coordenadasSchema = z.object({ lat: z.number(), lng: z.number() })

/** Mueve el pin de la primera casa (lo que hacen las pruebas del mock en el navegador). */
export async function fijarCoordenadasCasa(
  deps: Dependencias,
  entrada: unknown,
): Promise<Resultado<null>> {
  const permiso = soloPglite(deps)
  if (!permiso.ok) return permiso
  const p = coordenadasSchema.safeParse(entrada)
  if (!p.success) return falla('DATOS_INVALIDOS', 'Coordenadas inválidas.')
  const db = deps.conexion.db
  const [h] = await db
    .select({ id: hogares.id })
    .from(hogares)
    .orderBy(asc(hogares.creadaEn))
    .limit(1)
  if (!h) return ok(null)
  await db
    .update(hogaresPrivado)
    .set({ lat: p.data.lat, lng: p.data.lng })
    .where(eq(hogaresPrivado.hogarId, h.id))
  return ok(null)
}
