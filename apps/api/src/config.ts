import { existsSync } from 'node:fs'
import { esTelefonoGT, normalizarTelefono } from '@fixer/domain'
import { z } from 'zod'

/** Teléfono del admin de la semilla en desarrollo/piloto (8 dígitos, sin +502). */
const ADMIN_TELEFONO_DEFECTO = '55550201'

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
  /**
   * URL pública de la API (sin `/` al final). Arma los enlaces que vencen de los archivos guardados
   * en disco. Sin ella, se usa el origen de cada petición.
   */
  urlPublica: string | null
  /** Dónde se guardan fotos, comprobantes y documentos. */
  archivos: ConfigArchivos
  /** Peticiones por hora desde una misma IP (además del límite por teléfono). */
  limiteIp: { accesoPorHora: number; publicoPorHora: number }
  /** Detrás de un proxy (Vercel, Nginx): la IP real viene en `X-Forwarded-For`. */
  confiarProxy: boolean
  /** El equipo (admin y agentes) debe tener el segundo paso (autenticador) activo para usar el panel. */
  totpAdminObligatorio: boolean
  /** Cómo salen los avisos. Hoy solo `bandeja` (WhatsApp simulado: se guardan en la base). */
  avisos: 'bandeja' | 'whatsapp'
  /**
   * Precio automático: al crear la solicitud se calcula con el tarifario y nace confirmada con su pago
   * pendiente. En producción viene encendido; se apaga con FIXER_PRECIO_AUTOMATICO=0.
   */
  precioAutomatico: boolean
  /** Cómo se cobra con tarjeta. Hoy solo `manual`: el equipo pega el enlace de pago. */
  pasarela: 'manual'
  /**
   * Correo del código (Resend). Sin `apiKey` no se manda nada.
   * `prueba` es una copia; el enviador no la usa en producción.
   */
  correo: { apiKey: string | null; prueba: string | null; desde: string }
  /** Segundos que dura una conexión de eventos (SSE) antes de pedir que se reconecte. 0 = sin límite. */
  sseDuracionMaxSeg: number
  /**
   * Solo pruebas de navegador, y solo en desarrollo: acepta la hora de la cabecera
   * `X-Fixer-Reloj` y las rutas `/v1/pruebas/*` (reiniciar la base y leer el estado crudo).
   */
  modoPruebas: boolean
  /**
   * Retención en días (pendiente de confirmar con Edgar). Sin valor, la de `FIXO_CONFIG`:
   * fotos 30 días después de cerrar, DPI 30 días, chat 90 días después de cerrarse.
   */
  retencion: { fotosDias: number | null; dpiDias: number | null; chatDias: number | null }
  /**
   * Teléfono (8 dígitos) del admin de la semilla (`u-andrea`). Por defecto `55550201`.
   * Acepta `+502…` o con espacios; se guarda normalizado.
   */
  adminTelefono: string
  /** URL pública del sitio (sin `/` al final): arma los enlaces que Sofía manda. */
  sitioUrl: string
  /** Dominios a los que Sofía puede enlazar. */
  dominiosPermitidos: string[]
  /** WhatsApp Cloud API. null = apagado (sin webhook ni envíos). */
  whatsapp: ConfigWhatsapp | null
  sofia: ConfigSofia
}

export interface ConfigWhatsapp {
  appSecret: string
  verifyToken: string
  accessToken: string
  phoneNumberId: string
  /** Versión de la Graph API (por ejemplo `v23.0`). Se pide a propósito: no se adivina. */
  graphVersion: string
  /** Número oficial en formato internacional, sin `+` (502XXXXXXXX). */
  numeroOficial: string
}

export interface EntradaCadena {
  id: string
  adaptador: 'anthropic' | 'openai-compatible'
  modelo: string
  baseUrl: string | null
  /** La clave ya leída del entorno (`claveEnv`). */
  clave: string
  precioEntradaUsdMtok: number
  precioSalidaUsdMtok: number
  activo: boolean
}

export interface ConfigSofia {
  activa: boolean
  cadena: EntradaCadena[]
  presupuestoDiarioUsd: number
  maxMensajesDiaPorContacto: number
}

export type ConfigArchivos =
  | { tipo: 'memoria'; enlaceMinutos: number; secreto: string }
  | { tipo: 'disco'; dir: string; enlaceMinutos: number; secreto: string }
  | {
      tipo: 's3'
      enlaceMinutos: number
      secreto: string
      bucket: string
      region: string
      endpoint: string | null
      accessKeyId: string
      secretAccessKey: string
      /** R2, MinIO y Supabase Storage usan rutas (`endpoint/bucket/clave`). */
      pathStyle: boolean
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
  FIXER_API_URL_PUBLICA: z.string().url().optional().or(z.literal('')),
  FIXER_ARCHIVOS: z.enum(['disco', 's3', 'memoria']).optional().or(z.literal('')),
  FIXER_ARCHIVOS_DIR: z.string().optional(),
  FIXER_ARCHIVOS_ENLACE_MIN: z.coerce
    .number()
    .int()
    .min(1)
    .max(7 * 24 * 60)
    .optional(),
  FIXER_ARCHIVOS_SECRETO: z.string().optional(),
  FIXER_S3_BUCKET: z.string().optional(),
  FIXER_S3_REGION: z.string().optional(),
  FIXER_S3_ENDPOINT: z.string().optional(),
  FIXER_S3_ACCESS_KEY_ID: z.string().optional(),
  FIXER_S3_SECRET_ACCESS_KEY: z.string().optional(),
  FIXER_S3_PATH_STYLE: z.string().optional(),
  FIXER_LIMITE_IP_ACCESO: z.coerce.number().int().min(1).optional(),
  FIXER_LIMITE_IP_PUBLICO: z.coerce.number().int().min(1).optional(),
  FIXER_CONFIAR_PROXY: z.string().optional(),
  FIXER_TOTP_ADMIN_OBLIGATORIO: z.string().optional(),
  FIXER_AVISOS: z.enum(['bandeja', 'whatsapp']).optional().or(z.literal('')),
  FIXER_PRECIO_AUTOMATICO: z.string().optional(),
  FIXER_PASARELA: z.enum(['manual']).optional().or(z.literal('')),
  FIXER_RESEND_API_KEY: z.string().optional(),
  FIXER_CORREO_PRUEBA: z.string().optional(),
  FIXER_CORREO_DESDE: z.string().optional(),
  FIXER_SSE_DURACION_MAX_SEG: z.coerce.number().int().min(0).optional(),
  FIXER_MODO_PRUEBAS: z.string().optional(),
  FIXER_RETENCION_FOTOS_DIAS: z.coerce.number().int().min(1).max(3650).optional(),
  FIXER_RETENCION_DPI_DIAS: z.coerce.number().int().min(1).max(3650).optional(),
  FIXER_RETENCION_CHAT_DIAS: z.coerce.number().int().min(1).max(3650).optional(),
  FIXER_ADMIN_TELEFONO: z.string().optional(),
  FIXER_SITIO_URL: z.string().url().optional().or(z.literal('')),
  FIXER_DOMINIOS_PERMITIDOS: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  META_WEBHOOK_VERIFY_TOKEN: z.string().optional(),
  META_ACCESS_TOKEN: z.string().optional(),
  META_PHONE_NUMBER_ID: z.string().optional(),
  META_GRAPH_VERSION: z.string().optional(),
  META_NUMERO_OFICIAL: z.string().optional(),
  SOFIA_ACTIVA: z.string().optional(),
  SOFIA_LLM_CADENA: z.string().optional(),
  SOFIA_PRESUPUESTO_DIARIO_USD: z.coerce.number().min(0).optional(),
  SOFIA_MAX_MENSAJES_DIA_POR_CONTACTO: z.coerce.number().int().min(1).optional(),
})

const esquemaCadena = z
  .array(
    z.object({
      id: z.string().min(1).max(40),
      adaptador: z.enum(['anthropic', 'openai-compatible']),
      modelo: z.string().min(1).max(120),
      baseUrl: z.string().url().optional(),
      claveEnv: z.string().regex(/^[A-Z][A-Z0-9_]{2,60}$/),
      precioEntradaUsdMtok: z.number().min(0),
      precioSalidaUsdMtok: z.number().min(0),
      activo: z.boolean().default(true),
    }),
  )
  .max(8)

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

  const modoPruebas = bandera(e.FIXER_MODO_PRUEBAS, false)
  if (modoPruebas && !desarrollo) {
    throw new Error('FIXER_MODO_PRUEBAS solo se permite con FIXER_ENTORNO=desarrollo.')
  }

  if (entorno === 'produccion' && !e.FIXER_ADMIN_TELEFONO?.trim()) {
    throw new Error('FIXER_ADMIN_TELEFONO es obligatorio en producción: es quien administra Fixer.')
  }
  const adminTelefono = normalizarTelefono(e.FIXER_ADMIN_TELEFONO?.trim() || ADMIN_TELEFONO_DEFECTO)
  if (!esTelefonoGT(adminTelefono)) {
    throw new Error(
      'FIXER_ADMIN_TELEFONO debe ser un teléfono de Guatemala de 8 dígitos (p. ej. 55550201 o +50255550201).',
    )
  }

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
    urlPublica: e.FIXER_API_URL_PUBLICA?.trim().replace(/\/+$/, '') || null,
    archivos: leerArchivos(e, pepper, desarrollo),
    limiteIp: {
      accesoPorHora: e.FIXER_LIMITE_IP_ACCESO ?? 60,
      publicoPorHora: e.FIXER_LIMITE_IP_PUBLICO ?? 30,
    },
    confiarProxy: bandera(e.FIXER_CONFIAR_PROXY, false),
    totpAdminObligatorio: bandera(e.FIXER_TOTP_ADMIN_OBLIGATORIO, !desarrollo),
    avisos: e.FIXER_AVISOS === 'whatsapp' ? 'whatsapp' : 'bandeja',
    precioAutomatico: bandera(e.FIXER_PRECIO_AUTOMATICO, !desarrollo),
    pasarela: 'manual',
    correo: leerCorreo(e),
    sseDuracionMaxSeg: e.FIXER_SSE_DURACION_MAX_SEG ?? 0,
    modoPruebas,
    retencion: {
      fotosDias: e.FIXER_RETENCION_FOTOS_DIAS ?? null,
      dpiDias: e.FIXER_RETENCION_DPI_DIAS ?? null,
      chatDias: e.FIXER_RETENCION_CHAT_DIAS ?? null,
    },
    adminTelefono,
    sitioUrl: e.FIXER_SITIO_URL?.trim().replace(/\/+$/, '') || origenes[0] || 'http://localhost:3000',
    dominiosPermitidos: lista(e.FIXER_DOMINIOS_PERMITIDOS).length
      ? lista(e.FIXER_DOMINIOS_PERMITIDOS).map((d) => d.toLowerCase())
      : ['fixer.gt', 'wa.me'],
    whatsapp: leerWhatsapp(e, entorno),
    sofia: leerSofia(e, env),
  }
}

function leerWhatsapp(
  e: z.infer<typeof esquemaEntorno>,
  entorno: Entorno,
): ConfigWhatsapp | null {
  const campos = {
    META_APP_SECRET: e.META_APP_SECRET?.trim(),
    META_WEBHOOK_VERIFY_TOKEN: e.META_WEBHOOK_VERIFY_TOKEN?.trim(),
    META_ACCESS_TOKEN: e.META_ACCESS_TOKEN?.trim(),
    META_PHONE_NUMBER_ID: e.META_PHONE_NUMBER_ID?.trim(),
    META_GRAPH_VERSION: e.META_GRAPH_VERSION?.trim(),
    META_NUMERO_OFICIAL: e.META_NUMERO_OFICIAL?.trim(),
  }
  const puestos = Object.values(campos).filter(Boolean).length
  if (puestos === 0) return null
  const faltan = Object.entries(campos)
    .filter(([, v]) => !v)
    .map(([k]) => k)
  if (faltan.length) throw new Error(`Para activar WhatsApp faltan: ${faltan.join(', ')}.`)
  if (!/^v\d+\.\d+$/.test(campos.META_GRAPH_VERSION!)) {
    throw new Error('META_GRAPH_VERSION debe verse así: v23.0 (revisa la versión vigente en Meta).')
  }
  if (!/^502\d{8}$/.test(campos.META_NUMERO_OFICIAL!)) {
    throw new Error('META_NUMERO_OFICIAL va en formato internacional sin +: 502XXXXXXXX.')
  }
  if (campos.META_APP_SECRET!.length < 16 || campos.META_WEBHOOK_VERIFY_TOKEN!.length < 16) {
    throw new Error('META_APP_SECRET y META_WEBHOOK_VERIFY_TOKEN deben tener al menos 16 caracteres.')
  }
  void entorno
  return {
    appSecret: campos.META_APP_SECRET!,
    verifyToken: campos.META_WEBHOOK_VERIFY_TOKEN!,
    accessToken: campos.META_ACCESS_TOKEN!,
    phoneNumberId: campos.META_PHONE_NUMBER_ID!,
    graphVersion: campos.META_GRAPH_VERSION!,
    numeroOficial: campos.META_NUMERO_OFICIAL!,
  }
}

function leerSofia(
  e: z.infer<typeof esquemaEntorno>,
  env: Record<string, string | undefined>,
): ConfigSofia {
  const activa = bandera(e.SOFIA_ACTIVA, false)
  let crudo: unknown = []
  if (e.SOFIA_LLM_CADENA?.trim()) {
    try {
      crudo = JSON.parse(e.SOFIA_LLM_CADENA)
    } catch {
      throw new Error('SOFIA_LLM_CADENA no es un JSON válido.')
    }
  }
  const p = esquemaCadena.safeParse(crudo)
  if (!p.success) throw new Error('SOFIA_LLM_CADENA tiene entradas inválidas.')
  const cadena: EntradaCadena[] = p.data.map((x) => ({
    id: x.id,
    adaptador: x.adaptador,
    modelo: x.modelo,
    baseUrl: x.baseUrl?.replace(/\/+$/, '') ?? null,
    clave: env[x.claveEnv]?.trim() ?? '',
    precioEntradaUsdMtok: x.precioEntradaUsdMtok,
    precioSalidaUsdMtok: x.precioSalidaUsdMtok,
    activo: x.activo,
  }))
  if (activa) {
    if (!cadena.some((x) => x.activo)) throw new Error('SOFIA_ACTIVA=1 necesita al menos un proveedor activo en SOFIA_LLM_CADENA.')
    const sinClave = cadena.filter((x) => x.activo && !x.clave).map((x) => x.id)
    if (sinClave.length) throw new Error(`Falta la clave de: ${sinClave.join(', ')}.`)
    const sinUrl = cadena.filter((x) => x.activo && x.adaptador === 'openai-compatible' && !x.baseUrl).map((x) => x.id)
    if (sinUrl.length) throw new Error(`Falta baseUrl en: ${sinUrl.join(', ')}.`)
  }
  return {
    activa,
    cadena,
    presupuestoDiarioUsd: e.SOFIA_PRESUPUESTO_DIARIO_USD ?? 5,
    maxMensajesDiaPorContacto: e.SOFIA_MAX_MENSAJES_DIA_POR_CONTACTO ?? 60,
  }
}

function leerCorreo(e: {
  FIXER_RESEND_API_KEY?: string
  FIXER_CORREO_PRUEBA?: string
  FIXER_CORREO_DESDE?: string
}): ConfigApi['correo'] {
  const pruebaCruda = e.FIXER_CORREO_PRUEBA?.trim() ?? ''
  if (pruebaCruda && (pruebaCruda.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(pruebaCruda))) {
    throw new Error('FIXER_CORREO_PRUEBA tiene que ser un correo válido.')
  }
  const desde = e.FIXER_CORREO_DESDE?.trim() || 'Fixer <onboarding@resend.dev>'
  if (!desde.includes('@') || desde.length > 200) {
    throw new Error(
      'FIXER_CORREO_DESDE tiene que incluir un correo, por ejemplo Fixer <avisos@fixer.gt>.',
    )
  }
  return {
    apiKey: e.FIXER_RESEND_API_KEY?.trim() || null,
    prueba: pruebaCruda || null,
    desde,
  }
}

function leerArchivos(
  e: z.infer<typeof esquemaEntorno>,
  pepper: string,
  desarrollo: boolean,
): ConfigArchivos {
  // El secreto firma los enlaces que vencen. Si no viene aparte, se deriva del pepper.
  const secreto = e.FIXER_ARCHIVOS_SECRETO?.trim() || `archivos:${pepper}`
  if (secreto.length < 32)
    throw new Error('FIXER_ARCHIVOS_SECRETO debe tener al menos 32 caracteres.')
  const enlaceMinutos = e.FIXER_ARCHIVOS_ENLACE_MIN ?? 30
  const tipo = e.FIXER_ARCHIVOS || (e.FIXER_S3_BUCKET ? 's3' : 'disco')
  if (tipo === 'memoria') {
    if (!desarrollo) throw new Error('FIXER_ARCHIVOS=memoria es solo para desarrollo y pruebas.')
    return { tipo, enlaceMinutos, secreto }
  }
  if (tipo === 'disco') {
    return { tipo, dir: e.FIXER_ARCHIVOS_DIR?.trim() || '.archivos', enlaceMinutos, secreto }
  }
  const faltan = (
    [
      ['FIXER_S3_BUCKET', e.FIXER_S3_BUCKET],
      ['FIXER_S3_ACCESS_KEY_ID', e.FIXER_S3_ACCESS_KEY_ID],
      ['FIXER_S3_SECRET_ACCESS_KEY', e.FIXER_S3_SECRET_ACCESS_KEY],
    ] as const
  )
    .filter(([, v]) => !v?.trim())
    .map(([k]) => k)
  if (faltan.length) throw new Error(`Para guardar archivos en S3 faltan: ${faltan.join(', ')}.`)
  return {
    tipo: 's3',
    enlaceMinutos,
    secreto,
    bucket: e.FIXER_S3_BUCKET!.trim(),
    region: e.FIXER_S3_REGION?.trim() || 'auto',
    endpoint: e.FIXER_S3_ENDPOINT?.trim() || null,
    accessKeyId: e.FIXER_S3_ACCESS_KEY_ID!.trim(),
    secretAccessKey: e.FIXER_S3_SECRET_ACCESS_KEY!.trim(),
    pathStyle: bandera(e.FIXER_S3_PATH_STYLE, Boolean(e.FIXER_S3_ENDPOINT)),
  }
}

/**
 * ¿Es un teléfono de la lista de prueba? Acepta prefijos con `*` al final.
 * `*` solo, escrito a propósito, incluye a todos: así arranca el recorrido de prueba.
 * Cualquier otro prefijo necesita al menos 4 dígitos. `5*` no cuenta.
 * En producción el código nunca vuelve en la respuesta, aunque la lista diga `*`.
 */
export function esTelefonoDePrueba(telefono: string, lista: readonly string[]): boolean {
  return lista.some((t) => {
    if (t === '*') return true
    if (!t.endsWith('*')) return t === telefono
    const prefijo = t.slice(0, -1)
    return prefijo.length >= 4 && telefono.startsWith(prefijo)
  })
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
    urlPublica: null,
    archivos: {
      tipo: 'memoria',
      enlaceMinutos: 30,
      secreto: 'secreto-de-archivos-de-prueba-0123456789',
    },
    limiteIp: { accesoPorHora: 100_000, publicoPorHora: 100_000 },
    confiarProxy: false,
    totpAdminObligatorio: false,
    avisos: 'bandeja',
    precioAutomatico: false,
    pasarela: 'manual',
    correo: { apiKey: null, prueba: null, desde: 'Fixer <onboarding@resend.dev>' },
    sseDuracionMaxSeg: 0,
    modoPruebas: false,
    retencion: { fotosDias: null, dpiDias: null, chatDias: null },
    // Misma semilla que el mock/demo (`55550201`), no el teléfono del piloto.
    adminTelefono: '55550201',
    sitioUrl: 'http://127.0.0.1:3000',
    dominiosPermitidos: ['fixer.gt', 'wa.me'],
    whatsapp: null,
    sofia: { activa: false, cadena: [], presupuestoDiarioUsd: 5, maxMensajesDiaPorContacto: 60 },
    ...cambios,
  }
}
