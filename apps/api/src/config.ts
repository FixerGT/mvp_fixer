import { existsSync } from 'node:fs'
import { z } from 'zod'

/**
 * Configuración de la API, solo desde variables de entorno (ver `.env.example`).
 * Se valida al arrancar: si falta algo obligatorio en piloto o producción, no arranca.
 */

export const ENTORNOS = ['desarrollo', 'piloto', 'produccion'] as const
export type Entorno = (typeof ENTORNOS)[number]

/** Solo para desarrollo y pruebas. En piloto y producción `FIXER_PEPPER` es obligatorio. */
const PEPPER_DESARROLLO = 'solo-desarrollo-no-usar-en-produccion-0000000000'

const ORIGENES_DESARROLLO = ['http://localhost:3000', 'http://127.0.0.1:3000']

export interface ConfigApi {
  entorno: Entorno
  puerto: number
  /** Dónde escucha el servicio Node. 127.0.0.1 en local; 0.0.0.0 detrás de un proxy en un VPS. */
  host: string
  /** Si viene, Postgres (Neon, Supabase o VPS). Si no, PGlite. */
  databaseUrl: string | null
  /** Carpeta de PGlite, o `memoria` para una base que se borra al cerrar. */
  pgliteDir: string
  /** Secreto del servidor para el HMAC de los códigos. Nunca en el repositorio. */
  pepper: string
  /** Orígenes de la web que pueden llamar a la API con cookies. */
  origenes: string[]
  /** Piloto: devolver el código en la respuesta, solo a `telefonosPrueba`. Nunca en producción. */
  codigoEnPantalla: boolean
  /** Teléfonos de prueba (8 dígitos). Un `*` al final acepta un prefijo: `5555*`. */
  telefonosPrueba: string[]
  migrarAlArrancar: boolean
  semillaAlArrancar: boolean
}

const lista = (v: string | undefined) =>
  (v ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)

const bandera = (v: string | undefined, porDefecto: boolean) =>
  v === undefined || v === '' ? porDefecto : v === '1' || v.toLowerCase() === 'true'

const esquemaEntorno = z.object({
  FIXER_ENTORNO: z.enum(ENTORNOS).default('desarrollo'),
  FIXER_API_PUERTO: z.coerce.number().int().min(1).max(65535).default(3510),
  FIXER_API_HOST: z.string().default('127.0.0.1'),
  DATABASE_URL: z.string().optional(),
  FIXER_PGLITE_DIR: z.string().optional(),
  FIXER_PEPPER: z.string().optional(),
  FIXER_ORIGENES: z.string().optional(),
  FIXER_CODIGO_EN_PANTALLA: z.string().optional(),
  FIXER_TELEFONOS_PRUEBA: z.string().optional(),
  FIXER_MIGRAR_AL_ARRANCAR: z.string().optional(),
  FIXER_SEMILLA_AL_ARRANCAR: z.string().optional(),
})

/** Carga `apps/api/.env` si existe (sin pisar lo que ya viene del entorno). */
export function cargarArchivoEnv(ruta = '.env') {
  if (existsSync(ruta)) process.loadEnvFile(ruta)
}

export function leerConfig(env: Record<string, string | undefined> = process.env): ConfigApi {
  const p = esquemaEntorno.safeParse(env)
  if (!p.success) {
    const campos = p.error.issues.map((i) => i.path.join('.')).join(', ')
    throw new Error(`Configuración inválida: revisa ${campos}`)
  }
  const e = p.data
  const entorno = e.FIXER_ENTORNO
  const desarrollo = entorno === 'desarrollo'

  const pepper = e.FIXER_PEPPER?.trim() || (desarrollo ? PEPPER_DESARROLLO : '')
  if (pepper.length < 32) {
    throw new Error(
      'FIXER_PEPPER es obligatorio fuera de desarrollo y debe tener al menos 32 caracteres.',
    )
  }

  const origenes = lista(e.FIXER_ORIGENES)
  if (!origenes.length && !desarrollo) {
    throw new Error('FIXER_ORIGENES es obligatorio fuera de desarrollo (p. ej. https://fixer.gt).')
  }

  const codigoPedido = bandera(e.FIXER_CODIGO_EN_PANTALLA, false)
  return {
    entorno,
    puerto: e.FIXER_API_PUERTO,
    host: e.FIXER_API_HOST,
    databaseUrl: e.DATABASE_URL?.trim() || null,
    pgliteDir: e.FIXER_PGLITE_DIR?.trim() || '.pglite',
    pepper,
    origenes: origenes.length ? origenes : ORIGENES_DESARROLLO,
    // Nunca en producción, aunque alguien deje la variable encendida.
    codigoEnPantalla: codigoPedido && entorno !== 'produccion',
    telefonosPrueba: lista(e.FIXER_TELEFONOS_PRUEBA),
    migrarAlArrancar: bandera(e.FIXER_MIGRAR_AL_ARRANCAR, true),
    semillaAlArrancar: bandera(e.FIXER_SEMILLA_AL_ARRANCAR, desarrollo),
  }
}

/** ¿Es un teléfono de la lista de prueba? Acepta prefijos con `*` al final. */
export function esTelefonoDePrueba(telefono: string, lista: readonly string[]): boolean {
  return lista.some((t) => (t.endsWith('*') ? telefono.startsWith(t.slice(0, -1)) : t === telefono))
}

/** Config fija para pruebas: PGlite en memoria, sin código en pantalla. */
export function configDePrueba(cambios: Partial<ConfigApi> = {}): ConfigApi {
  return {
    entorno: 'desarrollo',
    puerto: 0,
    host: '127.0.0.1',
    databaseUrl: null,
    pgliteDir: 'memoria',
    pepper: 'pepper-de-prueba-0123456789-0123456789',
    origenes: ['http://127.0.0.1:3000'],
    codigoEnPantalla: false,
    telefonosPrueba: [],
    migrarAlArrancar: true,
    semillaAlArrancar: true,
    ...cambios,
  }
}
