import { crearDependencias } from './arranque'
import { cargarArchivoEnv, leerConfig } from './config'
import { enviadorDeAvisos } from './whatsapp/enviador-avisos'
import { iniciarTrabajador } from './trabajador/bucle'

/** Proceso aparte del trabajador (`node dist/trabajador.js`): outbox de avisos y tareas programadas. */
async function main() {
  cargarArchivoEnv()
  const config = leerConfig()
  if (!config.databaseUrl)
    throw new Error('El trabajador necesita DATABASE_URL: con PGlite las tareas corren dentro de la API.')
  const deps = await crearDependencias(config)
  if (config.migrarAlArrancar) await deps.conexion.migrar()
  const parar = iniciarTrabajador(deps, enviadorDeAvisos(deps))
  const cerrar = () => {
    parar()
    void deps.conexion.cerrar().finally(() => process.exit(0))
  }
  process.on('SIGINT', cerrar)
  process.on('SIGTERM', cerrar)
  console.info('[trabajador] listo')
}

main().catch((e: unknown) => {
  console.error('[trabajador] no arrancó:', e instanceof Error ? e.message : 'error desconocido')
  process.exit(1)
})
