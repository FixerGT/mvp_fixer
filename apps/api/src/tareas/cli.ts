import { crearDependencias } from '../arranque'
import { cargarArchivoEnv, leerConfig } from '../config'
import { correrRetencion } from './retencion'

/**
 * Tareas programadas. Hoy, una: `retencion` (una vez al día).
 *  - Desarrollo: `pnpm --filter @fixer/api tarea:retencion`
 *  - Servidor (cron del VPS): `node dist/tareas.js retencion`
 * Usa la misma configuración que la API (`DATABASE_URL`, almacén de archivos).
 */
async function main() {
  const tarea = process.argv[2]
  if (tarea !== 'retencion') {
    console.error('[tareas] uso: tareas retencion')
    process.exit(2)
  }
  cargarArchivoEnv()
  const config = leerConfig()
  const deps = await crearDependencias(config, { registro: () => undefined })
  try {
    if (config.migrarAlArrancar) await deps.conexion.migrar()
    const resumen = await correrRetencion(deps)
    // Solo conteos: nada de ids ni datos personales.
    console.info(`[tareas] retención lista ${JSON.stringify(resumen)}`)
  } finally {
    await deps.conexion.cerrar()
  }
}

main().catch((e: unknown) => {
  console.error('[tareas] falló:', e instanceof Error ? e.message : 'error desconocido')
  process.exit(1)
})
