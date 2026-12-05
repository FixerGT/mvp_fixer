import { prepararApi } from './arranque'
import { leerConfig } from './config'

/**
 * Entrada para funciones de Vercel (Node). La misma app que el servicio Node, sin servidor
 * propio: Vercel llama a `fetch` con cada petición (ver `api/index.js` y `vercel.json`).
 *
 *  - La base tiene que ser Postgres alojado (`DATABASE_URL`): PGlite no sobrevive entre llamadas.
 *    Las migraciones se corren al publicar (`pnpm --filter @fixer/api db:migrar`), no aquí.
 *  - Los archivos, en S3 compatible (R2, Supabase o AWS): la función no tiene disco propio.
 *  - Eventos en vivo (`/v1/eventos`): cada función vive poco y no comparte memoria con las demás,
 *    así que un cambio solo llega a las conexiones de la misma instancia. Las pantallas siguen al
 *    día con sus consultas periódicas. Con `FIXER_SSE_DURACION_MAX_SEG` (p. ej. 25) la conexión se
 *    cierra antes del límite de la función y el navegador se reconecta solo.
 */

let lista: Promise<(peticion: Request) => Response | Promise<Response>> | null = null

function app() {
  lista ??= (async () => {
    const config = leerConfig()
    if (!config.databaseUrl) throw new Error('En Vercel hace falta DATABASE_URL (Postgres).')
    if (config.archivos.tipo !== 's3')
      throw new Error('En Vercel los archivos van en S3 compatible (FIXER_S3_BUCKET y sus claves).')
    const { app } = await prepararApi({
      ...config,
      migrarAlArrancar: false,
      semillaAlArrancar: false,
      confiarProxy: true,
    })
    return app.fetch
  })()
  // Si falló al armar (p. ej. falta una variable), la próxima llamada lo vuelve a intentar.
  lista.catch(() => {
    lista = null
  })
  return lista
}

async function manejar(peticion: Request): Promise<Response> {
  return (await app())(peticion)
}

export const GET = manejar
export const POST = manejar
export const PUT = manejar
export const OPTIONS = manejar
export default { fetch: manejar }
