import type {
  AccionInput,
  Actor,
  Cliente,
  ClientePorEquipoInput,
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
  PosicionEnCamino,
  PosicionEnCaminoInput,
  EnCaminoVisible,
  ErrorRegla,
  Estado,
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
  AvisoEnBandeja,
  PropositoArchivo,
} from '@fixer/domain'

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

export interface MensajeEnviado {
  mensaje: Mensaje
  /** Se ocultó un teléfono, correo o enlace: la pantalla muestra el aviso al autor. */
  ocultado: boolean
}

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
  /** Crea la cuenta del cliente con su primera casa y abre su sesión. */
  crearCuentaCliente(
    input: CrearCuentaInput & { primerHogar: NuevoHogarInput },
  ): Promise<ResultadoRepo<{ cliente: Cliente; sesion: SesionAcceso }>>
  /** Cierra la sesión. Fase 3: borra la cookie; el token no hace falta. */
  cerrarSesion(token?: string): Promise<void>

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
  listarAvisos(): Promise<AvisoEnBandeja[]>

  /**
   * Avisa cuando cambian los datos. En el mock, al guardar (y desde otra pestaña); con la API,
   * por eventos del servidor (SSE) y, si se cortan, con consultas periódicas.
   */
  suscribir(cb: () => void): () => void
}