import type {
  TipoCuenta,
  AccionInput,
  Actor,
  AvisoCliente,
  CalificacionProveedor,
  Cliente,
  ClientePorEquipoInput,
  GuardarMisDatosInput,
  MisDatos,
  CodigosLlegada,
  CompletarCuentaInput,
  CrearCuentaInput,
  ErrorAcceso,
  EtapaPostulacion,
  Hogar,
  HogarVisible,
  Lector,
  NuevoHogarInput,
  NuevaPostulacionInput,
  Postulacion,
  PuntoVerificacion,
  PosicionEnCamino,
  PosicionEnCaminoInput,
  EnCaminoVisible,
  ErrorRegla,
  Estado,
  EstadoPostulacionPropio,
  DatosEventoCalendario,
  EventoBitacora,
  NuevaSolicitudInput,
  NuevaSolicitudPorEquipoInput,
  Proveedor,
  ServicioCatalogo,
  SesionAcceso,
  SolicitarCodigoInput,
  Solicitud,
  UsuarioInterno,
  VerificarCodigoInput,
  VerificacionHogar,
  VerificarHogarInput,
  ErrorChat,
  Mensaje,
  NoLeidosChat,
  RolChat,
  SituacionChat,
  CambioRecurrencia,
  Favorita,
  NuevaRecurrenciaInput,
  OfertaVisible,
  PerfilPersonal,
  PreferenciaHogar,
  PreferenciaHogarInput,
  Recurrencia,
  TrabajoVisible,
  AvisoEnBandeja,
  PropositoArchivo,
  Agenda,
  ComentarioVisible,
  Disponibilidad,
  DisponibilidadInput,
  Ganancias,
  CalendarioDespacho,
  FichaCliente,
  FiltroReporte,
  MotivoSugerencia,
  ReporteOperacion,
  Reputacion,
  Credito,
  DatosFactura,
  EntradaListaEspera,
  Factura,
  Liquidacion,
  PagoPersonal,
  Queja,
  Tarifario,
} from '@fixer/domain'

export type { GuardarMisDatosInput, MisDatos }

export type ErrorRepo =
  | ErrorRegla
  | ErrorAcceso
  | ErrorChat
  | { codigo: 'DATOS_INVALIDOS'; mensaje: string; campos: Record<string, string> }
  | { codigo: 'NO_ENCONTRADA'; mensaje: string }
  /** Solo `HttpRepository`: no hay sesión o venció. Hay que volver a entrar con el código. */
  | { codigo: 'SIN_SESION'; mensaje: string }
  /** Solo `HttpRepository`: el servidor no tiene esa ruta (p. ej. una API más vieja que la web). */
  | { codigo: 'NO_IMPLEMENTADO'; mensaje: string }
  /** Solo `HttpRepository`: demasiadas peticiones desde la misma conexión. Hay que esperar. */
  | { codigo: 'DEMASIADAS_PETICIONES'; mensaje: string }
  /** Solo `HttpRepository`: falló la red o el servidor. Se puede reintentar. */
  | { codigo: 'ERROR_SERVIDOR'; mensaje: string }

export type ResultadoRepo<T> = { ok: true; valor: T } | { ok: false; error: ErrorRepo }

export interface FiltroPostulaciones {
  etapas?: EtapaPostulacion[]
  texto?: string
}

export interface FiltroSolicitudes {
  estados?: Estado[]
  texto?: string
}

export interface RangoFechas {
  desde: string
  hasta: string
}

/** Respuesta al pedir un código. Es la misma exista o no una cuenta con ese teléfono. */
export interface CodigoEnviado {
  expiraEn: string
  /**
   * Solo el mock lo llena, para probar sin WhatsApp ni SMS. La web lo muestra únicamente
   * con `NEXT_PUBLIC_FIXER_MOCK=1`. En la fase 3 nunca viaja en la respuesta.
   */
  codigoDemo?: string
}

/** Cuenta con la que se abrió la sesión. El rol del equipo sale de aquí, no de la pantalla. */
export interface CuentaAcceso {
  id: string
  nombre: string
  rol?: UsuarioInterno['rol']
}

/**
 * Resultado de verificar un código:
 *  - `sesion`: la cuenta existe y está activa; se abre una sesión de 30 días.
 *  - `alta`: teléfono verificado de un cliente sin cuenta; con `permisoAlta` se crea la cuenta
 *    (nombre + primera casa) sin volver a pedir el código. Solo ocurre en la entrada de clientes.
 */
export type AccesoVerificado =
  | { resultado: 'sesion'; sesion: SesionAcceso; cuenta: CuentaAcceso }
  | { resultado: 'alta'; permisoAlta: string; telefono: string; expiraEn: string }

/** Entrar con WhatsApp: la persona nos escribe una frase desde su número. */
export interface EntradaWhatsapp {
  retoId: string
  /** Solo el navegador que pidió el reto lo tiene: con él recoge la sesión. */
  reclamo: string
  /** Enlace que abre WhatsApp con la frase ya escrita. */
  enlace: string
  venceEn: string
}

export type EstadoEntradaWhatsapp =
  | { estado: 'pendiente' }
  | { estado: 'vencido' }
  | { estado: 'listo'; acceso: AccesoVerificado }

/** Una conversación de Sofía en la bandeja del equipo. */
export interface ConversacionEnLista {
  id: string
  estado: 'sofia' | 'equipo' | 'cerrada'
  tomadaPor: string | null
  motivoPase: string | null
  actualizadaEn: string
  /** Últimos 2 dígitos: lo justo para distinguir conversaciones. */
  telefonoOculto: string
  nombre: string | null
  ultimoMensaje: string
}

export interface MensajeDeConversacion {
  id: string
  rol: 'cliente' | 'sofia' | 'equipo' | 'sistema'
  texto: string
  creadoEn: string
  herramientas: { nombre: string; ok: boolean }[]
  guardas: string[]
}

export interface DetalleConversacion extends ConversacionEnLista {
  mensajes: MensajeDeConversacion[]
  /** Si se puede responder con texto libre (la persona escribió hace menos de 24 horas). */
  ventanaAbierta: boolean
}

/** La conversación de un servicio tal como la ve quien la abre. */
export interface Conversacion {
  solicitudId: string
  rol: RolChat
  situacion: SituacionChat
  puedeEscribir: boolean
  /** Nombres de pila. `personal` es null mientras no hay persona asignada. */
  participantes: { cliente: string; personal: string | null }
  /** En orden de envío. El personal solo ve los de su asignación. */
  mensajes: Mensaje[]
}

/** Oferta que manda una persona del personal a un trabajo publicado. */
export interface NuevaOfertaInput {
  montoCentavos: number
  comentario?: string
}

/** Respuesta de la persona a un servicio que Fixer le ofreció en «Fixer elige». */
export interface RespuestaOfrecimientoInput {
  acepta: boolean
  motivo?: string
}

/** Persona a la que se puede ofrecer el servicio, en el orden en que se le ofrecería. */
export interface CandidataVisible {
  perfil: PerfilPersonal
  favorita: boolean
}

/** Archivo para subir: foto del servicio, comprobante de pago o documento de una postulación. */
export interface SubirArchivoInput {
  proposito: PropositoArchivo
  /** El contenido (en el navegador, el `File` elegido). */
  archivo: Blob
  /** Nombre original, solo para mostrarlo. */
  nombre: string
  /** Servicio al que pertenece (fotos y comprobantes). */
  solicitudId?: string | null
}

/** Referencia al archivo guardado. La pantalla la manda en la acción (`archivoId`). */
export interface ArchivoSubido {
  archivoId: string
  nombre: string
  tipoMime: string
  tamanoBytes: number
}

/** Persona sugerida para asignar (`sugerirPersonas`): puntaje y motivos. Sin teléfono. */
export interface SugerenciaVisible {
  proveedorId: string
  nombre: string
  foto: string | null
  reputacion: Reputacion
  favorita: boolean
  /** Cumple los requisitos (zona, día y turno, sin choque): se le puede asignar. */
  apta: boolean
  puntaje: number
  cargaDelDia: number
  motivos: MotivoSugerencia[]
}

export interface MensajeEnviado {
  mensaje: Mensaje
  /** Se ocultó un teléfono, correo o enlace: la pantalla muestra el aviso al autor. */
  ocultado: boolean
}

/** Lo que ve la persona del personal de sus calificaciones. */
export interface CalificacionesPersonal {
  /** Lo que ven los clientes: promedio con las calificaciones previas y servicios hechos. */
  reputacion: Reputacion
  /** De sus servicios en Fixer: calificaciones y etiquetas más repetidas (`calificacionDe`). */
  calificacion: CalificacionProveedor
  /** Últimos comentarios, con el nombre de pila del cliente y el municipio, como mucho. */
  comentarios: ComentarioVisible[]
}

/** Un servicio en la agenda del personal: el cliente solo por su nombre de pila. */
export interface ServicioEnAgenda {
  fecha: string
  turno: Solicitud['turno']
  solicitud: Solicitud
  cliente: string | null
}

/** Hoy y los próximos días, turno por turno, con su disponibilidad. */
export type AgendaPersonal = Agenda<ServicioEnAgenda> & { hoy: string }

/**
 * Contrato único de acceso a datos. Lo implementan:
 *  - `MockRepository` (demo, en el navegador)
 *  - `HttpRepository` (fase 3, contra `apps/api`). El servidor ignora el `actor` que llega en los
 *    argumentos: lo saca de la sesión (cookie httpOnly). Las mismas pruebas de contrato
 *    (`src/contrato`) corren contra los dos.
 */
export interface FixerRepository {
  crearSolicitud(input: NuevaSolicitudInput, actor: Actor): Promise<ResultadoRepo<Solicitud>>
  obtenerSolicitud(id: string): Promise<Solicitud | null>
  obtenerPorToken(token: string): Promise<Solicitud | null>
  listarSolicitudes(filtro?: FiltroSolicitudes): Promise<Solicitud[]>
  ejecutar(solicitudId: string, accion: AccionInput, actor: Actor): Promise<ResultadoRepo<Solicitud>>

  listarProveedores(): Promise<Proveedor[]>
  guardarProveedor(p: Proveedor, actor: Actor): Promise<ResultadoRepo<Proveedor>>
  listarUsuarios(): Promise<UsuarioInterno[]>
  guardarUsuario(u: UsuarioInterno, actor: Actor): Promise<ResultadoRepo<UsuarioInterno>>
  listarServicios(): Promise<ServicioCatalogo[]>
  guardarServicio(s: ServicioCatalogo, actor: Actor): Promise<ResultadoRepo<ServicioCatalogo>>

  bitacora(filtro?: { entidadId?: string }): Promise<EventoBitacora[]>

  crearPostulacion(input: NuevaPostulacionInput): Promise<ResultadoRepo<Postulacion>>
  listarPostulaciones(filtro?: FiltroPostulaciones): Promise<Postulacion[]>
  obtenerPostulacion(id: string): Promise<Postulacion | null>
  moverPostulacion(
    id: string,
    etapa: EtapaPostulacion,
    actor: Actor,
    opciones?: { nota?: string; motivoRechazo?: string },
  ): Promise<ResultadoRepo<Postulacion>>
  agregarNotaPostulacion(id: string, texto: string, actor: Actor): Promise<ResultadoRepo<Postulacion>>
  /** Todos los datos del titular, para que se los lleve. Solo el propio cliente. */
  exportarMisDatos(actor: Actor): Promise<ResultadoRepo<Record<string, unknown>>>
  /** Borra los datos personales del titular (los servicios y facturas se conservan sin sus datos). */
  borrarMiCuenta(actor: Actor): Promise<ResultadoRepo<{ borrada: true }>>
  /** Bandeja de Sofía. Solo nuestro equipo. */
  listarConversaciones(actor: Actor): Promise<ResultadoRepo<ConversacionEnLista[]>>
  obtenerConversacion(id: string, actor: Actor): Promise<ResultadoRepo<DetalleConversacion>>
  tomarConversacion(id: string, actor: Actor): Promise<ResultadoRepo<{ estado: string }>>
  devolverConversacionASofia(id: string, actor: Actor): Promise<ResultadoRepo<{ estado: string }>>
  cerrarConversacion(id: string, actor: Actor): Promise<ResultadoRepo<{ estado: string }>>
  responderConversacion(id: string, texto: string, actor: Actor): Promise<ResultadoRepo<{ enviado: true; conPlantilla: boolean }>>
  /** Segundo paso del equipo (app de autenticación). Solo nuestro equipo, sobre su propia cuenta. */
  estadoSegundoPaso(actor: Actor): Promise<ResultadoRepo<{ activo: boolean; obligatorio?: boolean }>>
  iniciarSegundoPaso(actor: Actor): Promise<ResultadoRepo<{ secreto: string; otpauth: string }>>
  confirmarSegundoPaso(actor: Actor, codigo: string): Promise<ResultadoRepo<{ activo: true }>>
  /** Decide un punto del checklist de verificación (7 puntos). Solo nuestro equipo. */
  decidirVerificacionPersonal(
    id: string,
    punto: PuntoVerificacion,
    decision: { estado: 'aprobado' | 'rechazado'; nota?: string; archivoId?: string | null; referenciasConfirmadas?: number },
    actor: Actor,
  ): Promise<ResultadoRepo<Postulacion>>

  buscarClientes(texto?: string): Promise<Cliente[]>
  obtenerCliente(id: string): Promise<Cliente | null>
  listarHogares(clienteId: string): Promise<Hogar[]>
  guardarHogar(h: Hogar, actor: Actor): Promise<ResultadoRepo<Hogar>>
  archivarHogar(id: string, actor: Actor): Promise<ResultadoRepo<Hogar>>
  obtenerHogarPara(
    hogarId: string,
    solicitudId: string | null,
    lector: Lector,
  ): Promise<HogarVisible | null>

  // ---------- acceso: teléfono + código, igual para cliente, proveedor y equipo ----------
  // Fase 3: el servidor guarda solo el hash del código, aplica los límites de `REGLAS_ACCESO`
  // y pone la sesión en una cookie httpOnly. Las firmas no cambian; `sesion.token` llega vacío.

  /** Pide un código para entrar. No revela si el teléfono tiene cuenta. */
  solicitarCodigo(input: SolicitarCodigoInput): Promise<ResultadoRepo<CodigoEnviado>>
  /** Comprueba el código y abre la sesión (o da el permiso de alta a un cliente nuevo). */
  verificarCodigo(input: VerificarCodigoInput): Promise<ResultadoRepo<AccesoVerificado>>
  /** Pide la frase para entrar con WhatsApp. Responde igual exista o no la cuenta. */
  iniciarEntradaWhatsapp(input: { tipo: TipoCuenta; telefono: string }): Promise<ResultadoRepo<EntradaWhatsapp>>
  /** ¿Ya nos escribió? Cuando sí, abre la sesión (o da el permiso de alta) una sola vez. */
  consultarEntradaWhatsapp(input: { retoId: string; reclamo: string; totp?: string }): Promise<ResultadoRepo<EstadoEntradaWhatsapp>>
  /** Crea la cuenta del cliente con su primera casa y abre su sesión. */
  crearCuentaCliente(
    input: CrearCuentaInput & { primerHogar: NuevoHogarInput },
  ): Promise<ResultadoRepo<{ cliente: Cliente; sesion: SesionAcceso }>>
  /** Cierra la sesión. Fase 3: borra la cookie; el token no hace falta. */
  cerrarSesion(token?: string): Promise<void>

  /** Nombre, teléfono y, en el personal, municipios. Solo la cuenta de quien entró. */
  obtenerMisDatos(actor: Actor): Promise<MisDatos | null>
  /** Guarda los datos de quien entró. El teléfono del cliente y del equipo no cambia aquí. */
  guardarMisDatos(input: GuardarMisDatosInput, actor: Actor): Promise<ResultadoRepo<MisDatos>>

  listarServiciosDeProveedor(proveedorId: string, rango: RangoFechas): Promise<Solicitud[]>
  obtenerServicioParaProveedor(solicitudId: string, proveedorId: string): Promise<Solicitud | null>

  listarSolicitudesDeCliente(clienteId: string): Promise<Solicitud[]>

  /**
   * Llegada en persona. Todas las lecturas de solicitudes devuelven el código de 4 dígitos
   * y el token del QR enmascarados; solo este método los entrega, y solo al cliente dueño,
   * el día del servicio y con el servicio asignado. Si no corresponde, devuelve null.
   */
  codigosDeLlegada(solicitudId: string, actor: Actor): Promise<CodigosLlegada | null>

  /** El equipo verifica la casa una sola vez (llamada, foto por WhatsApp o servicio anterior). */
  verificarHogar(
    hogarId: string,
    input: VerificarHogarInput,
    actor: Actor,
  ): Promise<ResultadoRepo<VerificacionHogar>>
  /** Cómo se verificó la casa, o null si está por verificar. No registra `vio_direccion`. */
  verificacionHogar(hogarId: string): Promise<VerificacionHogar | null>

  // ---------- chat del servicio: cliente, persona asignada y equipo ----------
  // Las reglas (quién, cuándo, ocultar contactos, límite por minuto) viven en `@fixer/domain`.
  // En el mock, los mensajes nuevos llegan por `suscribir`; en la fase 3, en tiempo real
  // (SSE o un servicio administrado) sin cambiar estas firmas.

  /** Conversación del servicio para este actor. SIN_PERMISO si no participa. */
  listarMensajes(solicitudId: string, actor: Actor): Promise<ResultadoRepo<Conversacion>>
  /** Envía un mensaje. Teléfonos, correos y enlaces se guardan como «•••». */
  enviarMensaje(solicitudId: string, texto: string, actor: Actor): Promise<ResultadoRepo<MensajeEnviado>>
  /** Marca como leído lo que este actor ve en la conversación. */
  marcarLeidos(solicitudId: string, actor: Actor): Promise<void>
  /** Mensajes sin leer del actor en todos sus servicios. */
  noLeidos(actor: Actor): Promise<NoLeidosChat>

  // ---------- el equipo pide a nombre de un cliente que llamó ----------

  /**
   * El equipo (agente o admin) abre la cuenta de un cliente que llamó: nombre y teléfono, sin
   * código. Queda en la bitácora quién la abrió y que fue por llamada. La privacidad queda
   * pendiente: la acepta el cliente al entrar por primera vez (`completarCuentaCliente`).
   */
  crearClientePorEquipo(input: ClientePorEquipoInput, actor: Actor): Promise<ResultadoRepo<Cliente>>
  /** El equipo pide una limpieza a nombre del cliente. Queda «Pedida por teléfono». */
  crearSolicitudPorEquipo(
    input: NuevaSolicitudPorEquipoInput,
    actor: Actor,
  ): Promise<ResultadoRepo<Solicitud>>
  /** El cliente confirma su nombre y acepta el aviso de privacidad. Solo el propio cliente. */
  completarCuentaCliente(
    clienteId: string,
    input: CompletarCuentaInput,
    actor: Actor,
  ): Promise<ResultadoRepo<Cliente>>

  // ---------- "Voy en camino" ----------
  // Se marca con `ejecutar(id, { tipo: 'marcar_en_camino' }, actor)`. Mientras va en camino, el
  // teléfono de la persona asignada manda su ubicación. Solo se guarda la última (sin historial),
  // se borra al llegar y no entra a la bitácora. Fase 3: en tiempo real (SSE o similar).

  /** Guarda la última ubicación de la persona asignada mientras va en camino. */
  actualizarPosicion(
    solicitudId: string,
    posicion: PosicionEnCaminoInput,
    actor: Actor,
  ): Promise<ResultadoRepo<PosicionEnCamino>>
  /**
   * El "en camino" visible para el cliente dueño, el equipo o la persona asignada.
   * null si no va en camino o si no le toca verlo. Trae la distancia a la casa, no el pin.
   */
  posicionEnCamino(solicitudId: string, lector: Lector): Promise<EnCaminoVisible | null>

  // ---------- cómo se elige a la persona: «Fixer elige» y «Con ofertas» ----------
  // Reglas en `@fixer/domain` (`modos.ts`, `ofertas.ts`). El cliente elige una oferta, pide un
  // cambio de persona o pasa su pedido a «Fixer elige» con `ejecutar` (`elegir_oferta`,
  // `pedir_cambio_persona`, `pasar_a_rapido`); el equipo ofrece con `ofrecer_servicio`.
  // Los vencimientos (ofrecimientos sin respuesta, publicaciones sin ofertas) y la asignación de
  // la persona elegida cuando el pago y la casa están verificados se aplican al leer.

  /** «Trabajos cerca» de esta persona del personal: sin dirección ni datos del cliente. */
  listarTrabajosCerca(actor: Actor): Promise<TrabajoVisible[]>
  /** Servicios que Fixer le ofrece a esta persona y esperan su respuesta. */
  listarOfrecimientos(actor: Actor): Promise<TrabajoVisible[]>
  /** El personal manda una oferta (precio y comentario corto) a un trabajo publicado. */
  ofertar(solicitudId: string, input: NuevaOfertaInput, actor: Actor): Promise<ResultadoRepo<TrabajoVisible>>
  /** El personal retira su oferta vigente. */
  retirarOferta(solicitudId: string, ofertaId: string, actor: Actor): Promise<ResultadoRepo<TrabajoVisible>>
  /** El personal acepta o rechaza el servicio que se le ofreció. Si rechaza, pasa a la siguiente. */
  responderOfrecimiento(
    solicitudId: string,
    input: RespuestaOfrecimientoInput,
    actor: Actor,
  ): Promise<ResultadoRepo<{ asignada: boolean }>>
  /** Ofertas de una solicitud con el perfil público de cada persona. Cliente dueño o equipo. */
  listarOfertas(solicitudId: string, actor: Actor): Promise<ResultadoRepo<OfertaVisible[]>>
  /** Candidatas para «Fixer elige», de mejor a peor (favorita primero). Solo el equipo. */
  candidatasParaOfrecer(solicitudId: string, actor: Actor): Promise<ResultadoRepo<CandidataVisible[]>>
  /** Foto, nombre de pila, calificación y servicios hechos. Nunca teléfono. */
  perfilesPersonal(ids: string[]): Promise<PerfilPersonal[]>

  // ---------- pedir en 1 toque ----------

  /** «Limpieza de siempre» de cada casa del cliente. */
  listarPreferenciasHogar(clienteId: string): Promise<PreferenciaHogar[]>
  guardarPreferenciaHogar(
    hogarId: string,
    input: PreferenciaHogarInput,
    actor: Actor,
  ): Promise<ResultadoRepo<PreferenciaHogar>>
  listarFavoritas(clienteId: string): Promise<Favorita[]>
  /** Marca como favorita a alguien con quien el cliente ya tuvo un servicio. */
  marcarFavorita(proveedorId: string, actor: Actor): Promise<ResultadoRepo<Favorita[]>>
  quitarFavorita(proveedorId: string, actor: Actor): Promise<ResultadoRepo<Favorita[]>>
  /** Limpieza fija: cada visita genera su solicitud unos días antes (al leer, en el mock). */
  crearRecurrencia(input: NuevaRecurrenciaInput, actor: Actor): Promise<ResultadoRepo<Recurrencia>>
  listarRecurrencias(clienteId: string): Promise<Recurrencia[]>
  cambiarRecurrencia(id: string, cambio: CambioRecurrencia, actor: Actor): Promise<ResultadoRepo<Recurrencia>>

  // ---------- autoservicio: avisos y calificación del personal ----------
  // Cancelar, cambiar la fecha, calificar y dejar propina van por `ejecutar` (acciones
  // `cancelar`, `reprogramar`, `evaluar` y `dar_propina`). El recibo se arma en la pantalla con
  // `reciboDe` del dominio. Los avisos salen de la bitácora (`avisos/avisos.ts`): no se guardan
  // aparte, solo qué leyó cada quien.

  /**
   * Avisos del cliente o de la persona del personal, del más nuevo al más viejo, con `leido`.
   * Equipo o actor sin sesión: lista vacía.
   */
  listarAvisos(actor: Actor): Promise<AvisoCliente[]>
  /** Marca avisos como leídos; `'todos'` marca los que tiene ahora. Solo los propios. */
  marcarAvisosLeidos(ids: readonly string[] | 'todos', actor: Actor): Promise<void>
  /**
   * Promedio, calificaciones y servicios de una persona del personal (`calificacionDe`).
   * Nunca quién calificó ni los comentarios.
   */
  calificacionProveedor(proveedorId: string): Promise<CalificacionProveedor>

  // ---------- día a día del personal ----------
  // Disponibilidad y zonas, ganancias, calificaciones y agenda. Los cálculos viven en
  // `@fixer/domain` (`personal/*`). Aceptar o rechazar un servicio ofrecido sigue en
  // `responderOfrecimiento`. La API llega en la tanda 3 (`METODOS_NO_IMPLEMENTADOS`).

  /**
   * Días, turnos, municipios, días libres y pausa de una persona. Si nunca la llenó, la de por
   * defecto. La propia persona o nuestro equipo.
   */
  obtenerDisponibilidad(proveedorId: string, actor: Actor): Promise<ResultadoRepo<Disponibilidad>>
  /** Guarda la disponibilidad de quien la cambia. Solo la propia persona; queda en la bitácora. */
  guardarDisponibilidad(input: DisponibilidadInput, actor: Actor): Promise<ResultadoRepo<Disponibilidad>>
  /** Ganancias de la semana y del mes, y la lista por servicio. Solo la propia persona. */
  gananciasPersonal(proveedorId: string, actor: Actor): Promise<ResultadoRepo<Ganancias>>
  /** Promedio, etiquetas y últimos comentarios, sin datos del cliente. Solo la propia persona. */
  calificacionesPersonal(proveedorId: string, actor: Actor): Promise<ResultadoRepo<CalificacionesPersonal>>
  /** Agenda de hoy y los próximos días con su disponibilidad. Solo la propia persona. */
  agendaPersonal(proveedorId: string, actor: Actor): Promise<ResultadoRepo<AgendaPersonal>>
  /**
   * Servicios listos para Google Calendar. `url` es el enlace firmado para suscribirse
   * (null en la demo: ahí se descarga el archivo). La calle solo va si ya se puede ver.
   */
  calendarioPersonal(
    proveedorId: string,
    actor: Actor,
  ): Promise<ResultadoRepo<{ url: string | null; eventos: DatosEventoCalendario[] }>>
  /**
   * Cómo va la postulación de quien entró con su teléfono. En la demo, `token` es el de la
   * sesión guardada. Con la API se ignora: el teléfono sale de la cookie.
   */
  estadoPostulacionPropia(token?: string): Promise<ResultadoRepo<EstadoPostulacionPropio>>

  // ---------- archivos ----------
  // Las reglas (tipo, tamaño, quién ve y cuándo se borra) viven en `archivos/reglas.ts`.
  // El mock revisa tipo y tamaño y guarda solo los metadatos (las fotos, como miniatura en la
  // solicitud). `HttpRepository` sube el contenido a la API; en la base queda solo la referencia y
  // las fotos se leen con enlaces que vencen.

  /** Sube un archivo y devuelve su referencia. Fotos y comprobantes llevan `solicitudId`. */
  subirArchivo(input: SubirArchivoInput): Promise<ResultadoRepo<ArchivoSubido>>
  /** Enlace que vence para abrir el archivo, si a este actor le toca verlo. null si no. */
  enlaceArchivo(archivoId: string): Promise<string | null>

  // ---------- avisos (WhatsApp simulado: bandeja de salida) ----------

  /** Avisos que Fixer mandaría (los más nuevos primero). Solo nuestro equipo. */
  listarBandejaAvisos(): Promise<AvisoEnBandeja[]>

  // ---------- operación del equipo ----------
  // Asignación sugerida, calendario de despacho, ficha del cliente, reportes y reenviar avisos.
  // Solo nuestro equipo (agente o admin). Los cálculos viven en `@fixer/domain`
  // (`asignacion-sugerida.ts` y `operacion/*`). Asignar o reasignar va por `ejecutar` (`asignar`).

  /** Personas para asignar, de mejor a peor, con puntaje y motivos. La primera apta es la sugerida. */
  sugerenciasAsignacion(solicitudId: string, actor: Actor): Promise<ResultadoRepo<SugerenciaVisible[]>>
  /** Personas por turno entre dos fechas (hasta 31 días), lo asignado y lo que falta por asignar. */
  calendarioDespacho(rango: RangoFechas, actor: Actor): Promise<ResultadoRepo<CalendarioDespacho>>
  /** Contacto, casas (sin dirección), historial, gasto, calificaciones, reclamos, favoritas y limpiezas fijas. */
  fichaCliente(clienteId: string, actor: Actor): Promise<ResultadoRepo<FichaCliente>>
  /** Ingresos, servicios, cancelaciones, reclamos, tiempo hasta asignar y calificación por periodo. */
  reporteOperacion(filtro: FiltroReporte, actor: Actor): Promise<ResultadoRepo<ReporteOperacion>>
  /** Vuelve a mandar al cliente el aviso del estado actual (bandeja de salida). Queda en la bitácora. */
  reenviarAviso(solicitudId: string, actor: Actor): Promise<ResultadoRepo<AvisoEnBandeja>>

  // ---------- módulos de la BC: tarifario, lista de espera, créditos, quejas, facturas y pago al personal ----------
  // Las reglas viven en `@fixer/domain` y los pasos puros en `mock/bc.ts` (los comparten el mock y
  // la API). Cobrar con tarjeta, reembolsar y aplicar crédito van por `ejecutar` (acciones de la
  // máquina de estados); los créditos, las facturas pendientes y el reparto del saldo los crea el
  // repositorio al guardar la transición.

  /** Versión del tarifario que rige hoy. Público: la usa la web para mostrar y calcular precios. */
  tarifarioVigente(): Promise<Tarifario>
  /** Todas las versiones, de la más vieja a la más nueva. Solo nuestro equipo. */
  listarTarifarios(actor: Actor): Promise<ResultadoRepo<Tarifario[]>>
  /** Versión nueva (empieza mañana o después). Solo la administración; nunca edita una existente. */
  crearTarifario(input: unknown, actor: Actor): Promise<ResultadoRepo<Tarifario>>

  /** Anota a alguien que espera su zona. Sin sesión; si ya estaba anotado, devuelve su entrada. */
  anotarListaEspera(input: unknown, actor: Actor | null): Promise<ResultadoRepo<EntradaListaEspera>>
  listarListaEspera(actor: Actor): Promise<ResultadoRepo<EntradaListaEspera[]>>
  /** Marca como avisadas a quienes ya se les dijo que llegamos a su zona. */
  marcarListaEsperaAvisada(ids: string[], actor: Actor): Promise<ResultadoRepo<EntradaListaEspera[]>>

  /** Créditos y saldo disponible. El propio cliente o nuestro equipo. */
  listarCreditos(clienteId: string, actor: Actor): Promise<ResultadoRepo<{ creditos: Credito[]; saldoCentavos: number }>>
  /** Crédito de cortesía. Solo nuestro equipo. */
  otorgarCredito(input: unknown, actor: Actor): Promise<ResultadoRepo<Credito>>

  registrarQueja(input: unknown, actor: Actor): Promise<ResultadoRepo<Queja>>
  /** Las quejas del cliente, o todas si es el equipo (con sus plazos). */
  listarQuejas(actor: Actor): Promise<ResultadoRepo<Queja[]>>
  acusarQueja(id: string, actor: Actor): Promise<ResultadoRepo<Queja>>
  resolverQueja(id: string, resolucion: string, actor: Actor): Promise<ResultadoRepo<Queja>>

  obtenerDatosFactura(clienteId: string, actor: Actor): Promise<ResultadoRepo<DatosFactura | null>>
  guardarDatosFactura(clienteId: string, input: unknown, actor: Actor): Promise<ResultadoRepo<DatosFactura>>
  /** Facturas pendientes, emitidas y anuladas. Solo nuestro equipo. */
  listarFacturas(actor: Actor): Promise<ResultadoRepo<Factura[]>>
  /** La factura de un servicio: el cliente dueño o nuestro equipo. */
  facturaDeSolicitud(solicitudId: string, actor: Actor): Promise<ResultadoRepo<Factura | null>>
  emitirFactura(id: string, input: unknown, actor: Actor): Promise<ResultadoRepo<Factura>>
  anularFactura(id: string, actor: Actor): Promise<ResultadoRepo<Factura>>

  obtenerPagoPersonal(actor: Actor): Promise<ResultadoRepo<PagoPersonal>>
  guardarPagoPersonal(input: unknown, actor: Actor): Promise<ResultadoRepo<PagoPersonal>>
  /** Arma los borradores de la semana anterior. Los lunes los genera el trabajador. Solo nuestro equipo. */
  generarLiquidaciones(actor: Actor): Promise<ResultadoRepo<Liquidacion[]>>
  listarLiquidaciones(actor: Actor): Promise<ResultadoRepo<Liquidacion[]>>
  /** Los pagos de una persona (sin borradores). La propia persona o nuestro equipo. */
  misLiquidaciones(personaId: string, actor: Actor): Promise<ResultadoRepo<Liquidacion[]>>
  aprobarLiquidacion(id: string, actor: Actor): Promise<ResultadoRepo<Liquidacion>>
  pagarLiquidacion(id: string, referencia: string, actor: Actor): Promise<ResultadoRepo<Liquidacion>>

  /**
   * Avisa cuando cambian los datos. En el mock, al guardar (y desde otra pestaña); con la API,
   * por eventos del servidor (SSE) y, si se cortan, con consultas periódicas.
   */
  suscribir(cb: () => void): () => void
}