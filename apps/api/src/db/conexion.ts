import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { drizzle as drizzleNodePg } from 'drizzle-orm/node-postgres'
import { migrate as migrarNodePg } from 'drizzle-orm/node-postgres/migrator'
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite'
import { migrate as migrarPglite } from 'drizzle-orm/pglite/migrator'
import pg from 'pg'
import { esquema } from './esquema'

/** Base de datos con el esquema de Fixer, sea PGlite o Postgres. El código no distingue. */
export type Db = PgDatabase<PgQueryResultHKT, typeof esquema>
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
/** Lo que aceptan las funciones de acceso a datos: la base o una transacción abierta. */
export type Ejecutor = Db | Tx

export interface Conexion {
  db: Db
  tipo: 'pglite' | 'postgres'
  migrar(): Promise<void>
  cerrar(): Promise<void>
}

/** Carpeta `drizzle/` con las migraciones, desde el código fuente o desde `dist/`. */
export function carpetaMigraciones(): string {
  const candidatas = [
    new URL('../../drizzle', import.meta.url),
    new URL('../drizzle', import.meta.url),
  ]
  for (const c of candidatas) {
    const ruta = fileURLToPath(c)
    if (existsSync(`${ruta}/meta/_journal.json`)) return ruta
  }
  throw new Error('No encontramos la carpeta de migraciones (apps/api/drizzle).')
}

/**
 * `DATABASE_URL` → Postgres (node-postgres). Sin ella → PGlite en `pgliteDir`
 * (o en memoria con `memoria`). Las mismas migraciones sirven para las dos.
 */
export function conectar(opciones: { databaseUrl: string | null; pgliteDir: string }): Conexion {
  if (opciones.databaseUrl) {
    const pool = new pg.Pool({ connectionString: opciones.databaseUrl, max: 5 })
    const db = drizzleNodePg(pool, { schema: esquema })
    return {
      db: db as unknown as Db,
      tipo: 'postgres',
      migrar: () => migrarNodePg(db, { migrationsFolder: carpetaMigraciones() }),
      cerrar: () => pool.end(),
    }
  }
  const cliente = opciones.pgliteDir === 'memoria' ? new PGlite() : new PGlite(opciones.pgliteDir)
  return deCliente(cliente)
}

/** Conexión sobre un PGlite ya creado (las pruebas clonan una base migrada). */
export function deCliente(cliente: PGlite): Conexion {
  const db = drizzlePglite({ client: cliente, schema: esquema })
  return {
    db: db as unknown as Db,
    tipo: 'pglite',
    migrar: () => migrarPglite(db, { migrationsFolder: carpetaMigraciones() }),
    cerrar: () => cliente.close(),
  }
}
