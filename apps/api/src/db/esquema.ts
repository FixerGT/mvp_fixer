import type {
  Actor,
  AltaPorEquipo,
  Hogar,
  MunicipioId,
  ServicioCatalogo,
  Solicitud,
  TipoCuenta,
  VerificacionHogar,
} from '@fixer/domain'
import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgSequence,
  pgTable,
  text,
} from 'drizzle-orm/pg-core'

/**
 * Esquema de Fixer en Postgres. Las mismas migraciones (carpeta `drizzle/`) sirven para PGlite
 * (desarrollo y pruebas) y para Postgres alojado (Neon, Supabase o un VPS).
 *
 * Criterio: columnas para lo que se busca, se filtra o decide permisos (dueño, estado, teléfono);
 * `jsonb` para la forma completa del dominio cuando es anidada (la solicitud con su historial,
 * cotizaciones y verificación). Así `aplicar()` recibe y devuelve el mismo objeto del dominio.
 * Las horas van como texto ISO en UTC (`2026-11-30T15:00:00.000Z`), igual que en el dominio, que
 * las compara como texto; las fechas de servicio, como `AAAA-MM-DD` en hora de Guatemala.
 */

/** Número correlativo del código visible de la solicitud (FX-0001). */
export const secuenciaSolicitud = pgSequence('solicitud_codigo_seq', { startWith: 1 })

// ---------- catálogo y personas ----------

export const servicios = pgTable('servicios', {
  id: text('id').primaryKey(),
  orden: integer('orden').notNull(),
  activo: boolean('activo').notNull(),
  datos: jsonb('datos').$type<ServicioCatalogo>().notNull(),
})

export const usuarios = pgTable('usuarios', {
  id: text('id').primaryKey(),
  nombre: text('nombre').notNull(),
  telefono: text('telefono').notNull().unique(),
  rol: text('rol', { enum: ['admin', 'agente'] }).notNull(),
  activo: boolean('activo').notNull(),
})

export const proveedores = pgTable('proveedores', {
  id: text('id').primaryKey(),
  nombre: text('nombre').notNull(),
  telefono: text('telefono').notNull().unique(),
  municipios: jsonb('municipios').$type<MunicipioId[]>().notNull(),
  activo: boolean('activo').notNull(),
  foto: text('foto'),
  identidadVerificadaEn: text('identidad_verificada_en'),
  reclamosPerdidos: integer('reclamos_perdidos').notNull().default(0),
})

export const clientes = pgTable('clientes', {
  id: text('id').primaryKey(),
  nombre: text('nombre').notNull(),
  telefono: text('telefono').notNull().unique(),
  correo: text('correo'),
  altaPorEquipo: jsonb('alta_por_equipo').$type<AltaPorEquipo>(),
  /** null = pendiente (cuenta abierta por el equipo); sin valor en las que abre el cliente. */
  privacidadAceptadaEn: text('privacidad_aceptada_en'),
  privacidadPendiente: boolean('privacidad_pendiente').notNull().default(false),
  creadoEn: text('creado_en').notNull(),
})

// ---------- casas: lo público y lo privado en tablas separadas ----------

export const hogares = pgTable(
  'hogares',
  {
    id: text('id').primaryKey(),
    clienteId: text('cliente_id')
      .notNull()
      .references(() => clientes.id),
    alias: text('alias').notNull(),
    tipo: text('tipo', { enum: ['casa', 'apartamento'] }).notNull(),
    habitaciones: integer('habitaciones').notNull(),
    banos: integer('banos').notNull(),
    niveles: integer('niveles').notNull(),
    mascotas: boolean('mascotas').notNull(),
    municipioId: text('municipio_id').$type<MunicipioId>().notNull(),
    zona: integer('zona'),
    archivada: boolean('archivada').notNull().default(false),
    /** undefined en el dominio = nunca se verificó; se guarda como ausencia de la clave. */
    verificacion: jsonb('verificacion').$type<{ valor: VerificacionHogar | null }>(),
    creadaEn: text('creada_en').notNull(),
    actualizadaEn: text('actualizada_en').notNull(),
  },
  (t) => [index('hogares_cliente_idx').on(t.clienteId)],
)

/**
 * Dirección exacta, referencias, acceso, pin y personas de confianza. Aparte para que ninguna
 * consulta la traiga por descuido: solo se lee al armar la vista con `vistaHogar()`.
 */
export const hogaresPrivado = pgTable('hogares_privado', {
  hogarId: text('hogar_id')
    .primaryKey()
    .references(() => hogares.id),
  direccion: text('direccion').notNull(),
  referencias: text('referencias').notNull(),
  acceso: jsonb('acceso').$type<Hogar['privado']['acceso']>().notNull(),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  personasDeConfianza: jsonb('personas_de_confianza')
    .$type<Hogar['privado']['personasDeConfianza']>()
    .notNull(),
})

// ---------- solicitudes ----------

export const solicitudes = pgTable(
  'solicitudes',
  {
    id: text('id').primaryKey(),
    codigo: text('codigo').notNull().unique(),
    /** Token del enlace de seguimiento (`/s/[token]`). */
    token: text('token').notNull().unique(),
    estado: text('estado').notNull(),
    clienteId: text('cliente_id')
      .notNull()
      .references(() => clientes.id),
    hogarId: text('hogar_id')
      .notNull()
      .references(() => hogares.id),
    proveedorId: text('proveedor_id'),
    fecha: text('fecha').notNull(),
    turno: text('turno').notNull(),
    creadaEn: text('creada_en').notNull(),
    actualizadaEn: text('actualizada_en').notNull(),
    /** La solicitud completa del dominio (incluye el código de llegada: nunca sale sin `sinSecretos`). */
    datos: jsonb('datos').$type<Solicitud>().notNull(),
  },
  (t) => [
    index('solicitudes_cliente_idx').on(t.clienteId),
    index('solicitudes_proveedor_fecha_idx').on(t.proveedorId, t.fecha),
    index('solicitudes_estado_idx').on(t.estado),
  ],
)

/** idempotencyKey → entidad creada. Evita duplicar una solicitud si se reintenta el envío. */
export const idempotencia = pgTable('idempotencia', {
  clave: text('clave').primaryKey(),
  entidad: text('entidad').notNull(),
  entidadId: text('entidad_id').notNull(),
  creadaEn: text('creada_en').notNull(),
})

// ---------- bitácora: solo se agregan filas (trigger en la migración 0001) ----------

export const bitacora = pgTable(
  'bitacora',
  {
    /** Orden de llegada; desempata eventos con la misma hora. */
    secuencia: bigint('secuencia', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    id: text('id').notNull().unique(),
    en: text('en').notNull(),
    actor: jsonb('actor').$type<Actor>().notNull(),
    accion: text('accion').notNull(),
    entidad: text('entidad').notNull(),
    entidadId: text('entidad_id').notNull(),
    antes: jsonb('antes').$type<Record<string, unknown> | null>(),
    despues: jsonb('despues').$type<Record<string, unknown> | null>(),
  },
  (t) => [index('bitacora_entidad_idx').on(t.entidadId)],
)

// ---------- acceso: solo hashes ----------

export const codigosAcceso = pgTable(
  'codigos_acceso',
  {
    id: text('id').primaryKey(),
    tipo: text('tipo').$type<TipoCuenta>().notNull(),
    telefono: text('telefono').notNull(),
    /** HMAC-SHA256 con `FIXER_PEPPER`. El código en claro nunca se guarda. */
    codigoHash: text('codigo_hash').notNull(),
    creadoEn: text('creado_en').notNull(),
    expiraEn: text('expira_en').notNull(),
    intentos: integer('intentos').notNull().default(0),
    usado: boolean('usado').notNull().default(false),
  },
  (t) => [index('codigos_acceso_telefono_idx').on(t.telefono, t.creadoEn)],
)

export const sesiones = pgTable(
  'sesiones',
  {
    /** SHA-256 del token de la cookie. El token en claro solo vive en el navegador. */
    tokenHash: text('token_hash').primaryKey(),
    tipo: text('tipo').$type<TipoCuenta>().notNull(),
    cuentaId: text('cuenta_id').notNull(),
    creadaEn: text('creada_en').notNull(),
    expiraEn: text('expira_en').notNull(),
  },
  (t) => [index('sesiones_cuenta_idx').on(t.cuentaId)],
)

export const permisosAlta = pgTable('permisos_alta', {
  tokenHash: text('token_hash').primaryKey(),
  telefono: text('telefono').notNull(),
  creadoEn: text('creado_en').notNull(),
  expiraEn: text('expira_en').notNull(),
  usado: boolean('usado').notNull().default(false),
})

export const esquema = {
  servicios,
  usuarios,
  proveedores,
  clientes,
  hogares,
  hogaresPrivado,
  solicitudes,
  idempotencia,
  bitacora,
  codigosAcceso,
  sesiones,
  permisosAlta,
  secuenciaSolicitud,
}
