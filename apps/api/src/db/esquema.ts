import type {
  Actor,
  AltaPorEquipo,
  Credito,
  DatosFactura,
  EntradaListaEspera,
  Factura,
  Liquidacion,
  PagoPersonal,
  Queja,
  Tarifario,
  Disponibilidad,
  Favorita,
  Hogar,
  Mensaje,
  MunicipioId,
  Postulacion,
  PreferenciaHogar,
  PropositoArchivo,
  Recurrencia,
  ReputacionBase,
  ServicioCatalogo,
  Solicitud,
  TipoAvisoWhatsApp,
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
  primaryKey,
  text,
  uniqueIndex,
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
  /** Secreto TOTP cifrado con el pepper. Hasta confirmarlo con un código, `totpActivoEn` es null. */
  totpSecreto: text('totp_secreto'),
  totpActivoEn: text('totp_activo_en'),
  /** Último paso de 30 s aceptado: el mismo código no sirve dos veces. */
  totpUltimoPaso: integer('totp_ultimo_paso'),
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
  /** Versión de términos y privacidad que aceptó (`VERSION_TERMINOS`). */
  terminosVersion: text('terminos_version'),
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

// ---------- postulaciones ----------

export const postulaciones = pgTable(
  'postulaciones',
  {
    id: text('id').primaryKey(),
    /** Código que ve la persona al postularse (PO-261129-ABCD). */
    referencia: text('referencia').notNull().unique(),
    etapa: text('etapa').notNull(),
    telefono: text('telefono').notNull(),
    creadaEn: text('creada_en').notNull(),
    actualizadaEn: text('actualizada_en').notNull(),
    /** La postulación completa del dominio (notas e historial incluidos). */
    datos: jsonb('datos').$type<Postulacion>().notNull(),
  },
  (t) => [index('postulaciones_etapa_idx').on(t.etapa, t.creadaEn)],
)

// ---------- chat del servicio: sin la bitácora, con retención ----------

export const mensajes = pgTable(
  'mensajes',
  {
    id: text('id').primaryKey(),
    solicitudId: text('solicitud_id')
      .notNull()
      .references(() => solicitudes.id),
    /** Persona asignada cuando se escribió (la que sigue asignada solo ve los suyos). */
    proveedorId: text('proveedor_id').notNull(),
    enviadoEn: text('enviado_en').notNull(),
    /** El mensaje del dominio, con el texto ya revisado (contactos ocultos) y quién lo leyó. */
    datos: jsonb('datos').$type<Mensaje>().notNull(),
  },
  (t) => [
    index('mensajes_solicitud_idx').on(t.solicitudId, t.enviadoEn),
    index('mensajes_proveedor_idx').on(t.proveedorId),
  ],
)

/** Último estado del chat que quedó en la bitácora («se abrió», «se cerró»), por solicitud. */
export const chats = pgTable('chats', {
  solicitudId: text('solicitud_id')
    .primaryKey()
    .references(() => solicitudes.id),
  estado: text('estado', { enum: ['sin_asignar', 'abierto', 'cerrado'] }).notNull(),
  proveedorId: text('proveedor_id'),
})

// ---------- «Voy en camino»: solo la última ubicación, se borra al llegar ----------

export const posicionesEnCamino = pgTable('posiciones_en_camino', {
  solicitudId: text('solicitud_id')
    .primaryKey()
    .references(() => solicitudes.id),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  precisionM: doublePrecision('precision_m').notNull(),
  en: text('en').notNull(),
})

// ---------- archivos: en la base solo la referencia; el contenido vive en el almacén ----------

export const archivos = pgTable(
  'archivos',
  {
    id: text('id').primaryKey(),
    /** Dónde está en el almacén (disco o S3). Nunca sale hacia afuera. */
    clave: text('clave').notNull().unique(),
    proposito: text('proposito').$type<PropositoArchivo>().notNull(),
    tipoMime: text('tipo_mime').notNull(),
    tamanoBytes: integer('tamano_bytes').notNull(),
    nombre: text('nombre').notNull(),
    /** Quién lo subió. null = una postulación sin cuenta. */
    subidoPor: jsonb('subido_por').$type<Pick<Actor, 'tipo' | 'id'>>(),
    solicitudId: text('solicitud_id'),
    /** Cuándo quedó ligado a su solicitud o postulación. Sin esto, se borra a las 24 h. */
    vinculadoEn: text('vinculado_en'),
    creadoEn: text('creado_en').notNull(),
    /** Se borró del almacén (retención). La fila queda como constancia, sin contenido. */
    borradoEn: text('borrado_en'),
  },
  (t) => [
    index('archivos_solicitud_idx').on(t.solicitudId),
    index('archivos_creado_idx').on(t.creadoEn),
  ],
)

// ---------- avisos: bandeja de salida (WhatsApp simulado) ----------

export const avisos = pgTable(
  'avisos',
  {
    secuencia: bigint('secuencia', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    id: text('id').notNull().unique(),
    creadoEn: text('creado_en').notNull(),
    tipo: text('tipo').$type<TipoAvisoWhatsApp>().notNull(),
    canal: text('canal', { enum: ['whatsapp'] }).notNull(),
    estado: text('estado', { enum: ['bandeja', 'pendiente', 'enviado', 'fallo'] }).notNull(),
    destinoTipo: text('destino_tipo', { enum: ['cliente', 'proveedor', 'telefono'] }).notNull(),
    /** Cuenta a la que va. El teléfono real se busca al enviar; aquí solo queda oculto. */
    destinoId: text('destino_id'),
    telefonoOculto: text('telefono_oculto').notNull(),
    solicitudId: text('solicitud_id'),
    texto: text('texto').notNull(),
    enlace: text('enlace'),
    /** Intentos de envío hechos. El trabajador reintenta a 1, 5, 30 y 120 min y marca `fallo` al 5.º. */
    intentos: integer('intentos').notNull().default(0),
    proximoIntentoEn: text('proximo_intento_en'),
    ultimoError: text('ultimo_error'),
    /** Id del mensaje en WhatsApp y cómo va su entrega (enviado, entregado, leído o fallido). */
    wamid: text('wamid'),
    estadoEntrega: text('estado_entrega'),
  },
  (t) => [
    index('avisos_creado_idx').on(t.creadoEn),
    index('avisos_estado_idx').on(t.estado, t.proximoIntentoEn),
    index('avisos_wamid_idx').on(t.wamid),
  ],
)

// ---------- personal: calificaciones previas y disponibilidad ----------

/** Calificaciones previas del personal (semilla). Las nuevas se suman encima (`reputacionDe`). */
export const reputaciones = pgTable('reputaciones', {
  proveedorId: text('proveedor_id').primaryKey(),
  datos: jsonb('datos').$type<ReputacionBase>().notNull(),
})

/** Días, turnos, municipios, días libres y pausa. Sin fila = la de por defecto del dominio. */
export const disponibilidades = pgTable('disponibilidades', {
  proveedorId: text('proveedor_id').primaryKey(),
  datos: jsonb('datos').$type<Disponibilidad>().notNull(),
})

// ---------- pedir en 1 toque ----------

/** «Limpieza de siempre» de cada casa (una fila por casa). */
export const preferenciasHogar = pgTable(
  'preferencias_hogar',
  {
    hogarId: text('hogar_id')
      .primaryKey()
      .references(() => hogares.id),
    clienteId: text('cliente_id')
      .notNull()
      .references(() => clientes.id),
    datos: jsonb('datos').$type<PreferenciaHogar>().notNull(),
  },
  (t) => [index('preferencias_hogar_cliente_idx').on(t.clienteId)],
)

export const favoritas = pgTable(
  'favoritas',
  {
    clienteId: text('cliente_id')
      .notNull()
      .references(() => clientes.id),
    proveedorId: text('proveedor_id').notNull(),
    datos: jsonb('datos').$type<Favorita>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.clienteId, t.proveedorId] })],
)

/** Limpiezas fijas. Cada visita genera su solicitud unos días antes (al leer). */
export const recurrencias = pgTable(
  'recurrencias',
  {
    id: text('id').primaryKey(),
    clienteId: text('cliente_id')
      .notNull()
      .references(() => clientes.id),
    hogarId: text('hogar_id')
      .notNull()
      .references(() => hogares.id),
    estado: text('estado').notNull(),
    proximaFecha: text('proxima_fecha').notNull(),
    datos: jsonb('datos').$type<Recurrencia>().notNull(),
  },
  (t) => [index('recurrencias_cliente_idx').on(t.clienteId)],
)

// ---------- avisos del cliente: solo qué leyó cada quien (los avisos salen de la bitácora) ----------

export const avisosLeidos = pgTable(
  'avisos_leidos',
  {
    /** `cliente:<id>` o `proveedor:<id>`. */
    cuenta: text('cuenta').notNull(),
    /** Id del evento de la bitácora que originó el aviso. */
    avisoId: text('aviso_id').notNull(),
    leidoEn: text('leido_en').notNull(),
  },
  (t) => [primaryKey({ columns: [t.cuenta, t.avisoId] })],
)

// ---------- límites por IP (la IP va como hash) ----------

export const limites = pgTable(
  'limites',
  {
    clave: text('clave').primaryKey(),
    conteo: integer('conteo').notNull(),
    expiraEn: text('expira_en').notNull(),
  },
  (t) => [index('limites_expira_idx').on(t.expiraEn)],
)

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
  postulaciones,
  mensajes,
  chats,
  posicionesEnCamino,
  archivos,
  avisos,
  reputaciones,
  disponibilidades,
  preferenciasHogar,
  favoritas,
  recurrencias,
  avisosLeidos,
  limites,
}

// ---------- módulos de la BC (forma completa en `datos`; columnas para filtrar) ----------

/** Versiones del tarifario. Nunca se editan: una nueva versión empieza en otra fecha. */
export const tarifarios = pgTable('tarifarios', {
  id: text('id').primaryKey(),
  vigenteDesde: text('vigente_desde').notNull(),
  datos: jsonb('datos').$type<Tarifario>().notNull(),
  creadoEn: text('creado_en').notNull(),
})

export const listaEspera = pgTable(
  'lista_espera',
  {
    id: text('id').primaryKey(),
    telefono: text('telefono').notNull(),
    municipioId: text('municipio_id').notNull(),
    zona: integer('zona'),
    avisadaEn: text('avisada_en'),
    datos: jsonb('datos').$type<EntradaListaEspera>().notNull(),
  },
  (t) => [index('lista_espera_zona_idx').on(t.municipioId, t.zona)],
)

export const creditos = pgTable(
  'creditos',
  {
    id: text('id').primaryKey(),
    clienteId: text('cliente_id')
      .notNull()
      .references(() => clientes.id),
    datos: jsonb('datos').$type<Credito>().notNull(),
  },
  (t) => [index('creditos_cliente_idx').on(t.clienteId)],
)

export const facturas = pgTable(
  'facturas',
  {
    id: text('id').primaryKey(),
    solicitudId: text('solicitud_id')
      .notNull()
      .references(() => solicitudes.id),
    estado: text('estado').notNull(),
    datos: jsonb('datos').$type<Factura>().notNull(),
  },
  (t) => [index('facturas_solicitud_idx').on(t.solicitudId), index('facturas_estado_idx').on(t.estado)],
)

export const quejas = pgTable(
  'quejas',
  {
    id: text('id').primaryKey(),
    clienteId: text('cliente_id'),
    venceResolucion: text('vence_resolucion').notNull(),
    resuelta: boolean('resuelta').notNull(),
    datos: jsonb('datos').$type<Queja>().notNull(),
  },
  (t) => [index('quejas_cliente_idx').on(t.clienteId), index('quejas_pendientes_idx').on(t.resuelta, t.venceResolucion)],
)

export const liquidaciones = pgTable(
  'liquidaciones',
  {
    id: text('id').primaryKey(),
    personaId: text('persona_id').notNull(),
    semanaInicio: text('semana_inicio').notNull(),
    estado: text('estado').notNull(),
    datos: jsonb('datos').$type<Liquidacion>().notNull(),
  },
  (t) => [uniqueIndex('liquidaciones_persona_semana_uq').on(t.personaId, t.semanaInicio)],
)

/** Ajustes del negocio que edita la administración (hoy: pago al personal). */
export const ajustes = pgTable('ajustes', {
  clave: text('clave').primaryKey(),
  datos: jsonb('datos').$type<PagoPersonal>().notNull(),
  actualizadoEn: text('actualizado_en').notNull(),
})

/** Datos de factura de cada cliente (NIT o consumidor final). */
export const datosFacturaClientes = pgTable('datos_factura_clientes', {
  clienteId: text('cliente_id')
    .primaryKey()
    .references(() => clientes.id),
  datos: jsonb('datos').$type<DatosFactura>().notNull(),
  actualizadoEn: text('actualizado_en').notNull(),
})

/** Tareas del trabajador: cuándo corrió cada una y cómo le fue. */
export const trabajos = pgTable('trabajos', {
  nombre: text('nombre').primaryKey(),
  ultimaCorrida: text('ultima_corrida'),
  ultimoResultado: text('ultimo_resultado', { enum: ['ok', 'error'] }),
  ultimoError: text('ultimo_error'),
})

// ---------- WhatsApp y Sofía ----------

/** Quién nos ha escrito por WhatsApp y cuándo (la ventana de 24 h para responder con texto libre). */
export const waContactos = pgTable('wa_contactos', {
  /** Número de WhatsApp (el `wa_id` de Meta: dígitos con código de país). */
  waId: text('wa_id').primaryKey(),
  ultimoEntranteEn: text('ultimo_entrante_en'),
  nombrePerfil: text('nombre_perfil'),
  creadoEn: text('creado_en').notNull(),
})

/** Mensajes que llegan por el webhook. `wamid` único: Meta repite entregas y aquí se descartan. */
export const waEntrantes = pgTable(
  'wa_entrantes',
  {
    wamid: text('wamid').primaryKey(),
    waId: text('wa_id').notNull(),
    tipo: text('tipo').notNull(),
    texto: text('texto'),
    recibidoEn: text('recibido_en').notNull(),
    procesadoEn: text('procesado_en'),
    /** Si un mensaje falla al procesarse se anota y no se reintenta sin fin. */
    error: text('error'),
  },
  (t) => [index('wa_entrantes_pendientes_idx').on(t.procesadoEn, t.recibidoEn), index('wa_entrantes_wa_idx').on(t.waId)],
)

/** Entrar con WhatsApp: la persona nos escribe una frase desde su número. La frase va como hash. */
export const retosWhatsapp = pgTable(
  'retos_whatsapp',
  {
    id: text('id').primaryKey(),
    telefono: text('telefono').notNull(),
    tipo: text('tipo', { enum: ['cliente', 'proveedor', 'equipo'] }).notNull(),
    hashFrase: text('hash_frase').notNull(),
    /** Con esto el navegador que pidió el reto recoge la sesión; solo se guarda su hash. */
    hashReclamo: text('hash_reclamo').notNull(),
    creadoEn: text('creado_en').notNull(),
    venceEn: text('vence_en').notNull(),
    cumplidoEn: text('cumplido_en'),
    /** La sesión ya se entregó: una sola vez. */
    entregadoEn: text('entregado_en'),
  },
  (t) => [index('retos_wa_telefono_idx').on(t.telefono, t.creadoEn), index('retos_wa_frase_idx').on(t.hashFrase)],
)

/** Una conversación de Sofía por número. El equipo la puede tomar y devolver. */
export const sofiaConversaciones = pgTable(
  'sofia_conversaciones',
  {
    id: text('id').primaryKey(),
    waId: text('wa_id').notNull().unique(),
    estado: text('estado', { enum: ['sofia', 'equipo', 'cerrada'] }).notNull(),
    /** Quién del equipo la tiene (null si la lleva Sofía). */
    tomadaPor: text('tomada_por'),
    motivoPase: text('motivo_pase'),
    creadaEn: text('creada_en').notNull(),
    actualizadaEn: text('actualizada_en').notNull(),
  },
  (t) => [index('sofia_conv_estado_idx').on(t.estado, t.actualizadaEn)],
)

export const sofiaMensajes = pgTable(
  'sofia_mensajes',
  {
    id: text('id').primaryKey(),
    conversacionId: text('conversacion_id')
      .notNull()
      .references(() => sofiaConversaciones.id),
    rol: text('rol', { enum: ['cliente', 'sofia', 'equipo', 'sistema'] }).notNull(),
    texto: text('texto').notNull(),
    herramientas: jsonb('herramientas').$type<{ nombre: string; ok: boolean }[]>(),
    /** Qué proveedor y modelo respondió, y cuánto costó (para el presupuesto diario). */
    proveedor: text('proveedor'),
    modelo: text('modelo'),
    tokensEntrada: integer('tokens_entrada'),
    tokensSalida: integer('tokens_salida'),
    tokensCache: integer('tokens_cache'),
    costoMicroUsd: integer('costo_micro_usd'),
    /** Qué guardas cambiaron la respuesta (enlace quitado, monto no autorizado…). */
    guardas: jsonb('guardas').$type<string[]>(),
    creadoEn: text('creado_en').notNull(),
  },
  (t) => [index('sofia_msg_conv_idx').on(t.conversacionId, t.creadoEn), index('sofia_msg_dia_idx').on(t.creadoEn)],
)
