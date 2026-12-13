import { serve } from '@hono/node-server'
import { prepararApi } from './arranque'
import { cargarArchivoEnv, leerConfig } from './config'
import { enviadorDeAvisos } from './whatsapp/enviador-avisos'
import { iniciarTrabajador } from './trabajador/bucle'

/**
 * Servicio Node (desarrollo local o VPS). Para funciones de Vercel se exporta la misma app
 * (`crearApp`) con el adaptador de Hono: no cambia el código de las rutas.
 */
async function main() {
  cargarArchivoEnv()
  const config = leerConfig()
  const { app, deps } = await prepararApi(config)
  const servidor = serve(
    { fetch: app.fetch, port: config.puerto, hostname: config.host },
    (info) => {
      console.info(
        `[api] Fixer escuchando en http://${info.address}:${info.port} · base ${deps.conexion.tipo} · entorno ${config.entorno}` +
          (config.codigoEnPantalla ? ' · código en pantalla para teléfonos de prueba' : '') +
          (config.correo.apiKey ? ' · correo preparado' : ''),
      )
    },
  )
  // Con PGlite (un solo proceso) las tareas corren aquí; con Postgres las corre `dist/trabajador.js`.
  const pararTrabajador = config.databaseUrl ? () => undefined : iniciarTrabajador(deps, enviadorDeAvisos(deps))
  const cerrar = () => {
    pararTrabajador()
    servidor.close()
    void deps.conexion.cerrar().finally(() => process.exit(0))
  }
  process.on('SIGINT', cerrar)
  process.on('SIGTERM', cerrar)
}

main().catch((e: unknown) => {
  console.error('[api] no arrancó:', e instanceof Error ? e.message : 'error desconocido')
  process.exit(1)
})
