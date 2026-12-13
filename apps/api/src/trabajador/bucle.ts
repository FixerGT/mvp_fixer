import { sql } from 'drizzle-orm'
import type { Dependencias } from '../servicios/base'
import type { EnviadorAvisos } from './cola'
import { correrCiclo, type ResultadoCiclo } from './ciclo'

/** Clave del candado de Postgres: solo un trabajador a la vez corre las tareas. */
const CLAVE_CANDADO = 420_001

/**
 * Una vuelta. En Postgres toma un candado que dura lo que dura la transacción (así se suelta solo
 * si el proceso muere y no depende de qué conexión del pool lo tomó); si otro trabajador lo tiene,
 * esta vuelta no hace nada. Con PGlite hay un solo proceso: no hace falta.
 */
export async function vuelta(deps: Dependencias, enviador: EnviadorAvisos): Promise<ResultadoCiclo | null> {
  if (deps.conexion.tipo !== 'postgres') return correrCiclo(deps, enviador)
  return deps.conexion.db.transaction(async (tx) => {
    const r = await tx.execute(sql`select pg_try_advisory_xact_lock(${CLAVE_CANDADO}) as ok`)
    const filas = (r as unknown as { rows?: Array<{ ok: boolean }> }).rows ?? (r as unknown as Array<{ ok: boolean }>)
    if (!filas[0]?.ok) return null
    return correrCiclo(deps, enviador)
  })
}

/** Corre las vueltas cada segundo hasta que se pare. Una vuelta que falla no detiene las siguientes. */
export function iniciarTrabajador(deps: Dependencias, enviador: EnviadorAvisos, cadaMs = 1_000): () => void {
  let activo = true
  let corriendo = false
  const t = setInterval(() => {
    if (!activo || corriendo) return
    corriendo = true
    vuelta(deps, enviador)
      .then((r) => {
        if (r?.errores.length) console.error('[trabajador] fallaron:', r.errores.map((e) => e.tarea).join(', '))
      })
      .catch((e: unknown) => console.error('[trabajador] vuelta falló:', e instanceof Error ? e.message : 'error'))
      .finally(() => {
        corriendo = false
      })
  }, cadaMs)
  return () => {
    activo = false
    clearInterval(t)
  }
}
