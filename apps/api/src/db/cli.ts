import { cargarArchivoEnv, leerConfig } from '../config'
import { conectar } from './conexion'
import { sembrar } from './semilla'

/**
 * `pnpm --filter @fixer/api db:migrar` y `db:semilla`. Usan `DATABASE_URL` si existe
 * (Postgres alojado) o la carpeta de PGlite local.
 */
async function main() {
  const orden = process.argv[2]
  cargarArchivoEnv()
  const config = leerConfig()
  const conexion = conectar(config)
  try {
    await conexion.migrar()
    console.info(`[db] migraciones al día (${conexion.tipo})`)
    if (orden === 'semilla') {
      await sembrar(conexion.db, { adminTelefono: config.adminTelefono, soloBase: config.entorno === 'produccion' })
      console.info(`[db] semilla aplicada (admin ${config.adminTelefono})`)
    }
  } finally {
    await conexion.cerrar()
  }
}

main().catch((e: unknown) => {
  console.error('[db] falló:', e instanceof Error ? e.message : 'error desconocido')
  process.exit(1)
})
