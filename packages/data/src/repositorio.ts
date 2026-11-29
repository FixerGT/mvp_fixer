import type {
  AccionInput,
  Actor,
  Cliente,
  Direccion,
  DireccionInput,
  ServicioParaPersonal,
  Sesion,
  ErrorRegla,
  Estado,
  EventoBitacora,
  NuevaSolicitudInput,
  Proveedor,
  ServicioCatalogo,
  Solicitud,
  UsuarioInterno,
} from '@fixer/domain'

export type ErrorRepo =
  | Omit<ErrorRegla, 'persistir'>
  | { codigo: 'DATOS_INVALIDOS'; mensaje: string; campos: Record<string, string> }
  | { codigo: 'NO_ENCONTRADA'; mensaje: string }
  | { codigo: 'DEMASIADOS_CODIGOS'; mensaje: string }
  | { codigo: 'CODIGO_INVALIDO'; mensaje: string }
  | { codigo: 'SESION_INVALIDA'; mensaje: string }

export type ResultadoRepo<T> = { ok: true; valor: T } | { ok: false; error: ErrorRepo }

export interface FiltroSolicitudes {
  estados?: Estado[]
  texto?: string
}

/**
 * Contrato único de acceso a datos. Lo implementan:
 *  - `MockRepository` (demo, en el navegador)
 *  - `HttpRepository` (fase 2, contra la API)
 * Las pantallas solo conocen esta interfaz.
 */
export interface FixerRepository {
  // ---------- acceso del cliente (teléfono + código) ----------

  /**
   * Manda un código de un solo uso al teléfono. Responde igual exista o no la cuenta.
   * `codigoDemo` solo viene en la demo, donde no hay WhatsApp real.
   */
  solicitarCodigo(telefono: string): Promise<ResultadoRepo<{ expiraEn: string; codigoDemo?: string }>>
  /** Si el código es correcto abre sesión. Crea la cuenta si es la primera vez (`nuevo`). */
  verificarCodigo(
    telefono: string,
    codigo: string,
  ): Promise<ResultadoRepo<{ sesion: Sesion; cliente: Cliente; nuevo: boolean }>>
  /** Cliente de una sesión vigente, o null si venció o no existe. */
  clienteDeSesion(token: string): Promise<Cliente | null>
  cerrarSesion(token: string): Promise<void>
  actualizarNombre(token: string, nombre: string): Promise<ResultadoRepo<Cliente>>
  /** Crea o edita una dirección guardada. Editar quita la verificación si cambia el lugar. */
  guardarDireccion(token: string, input: DireccionInput): Promise<ResultadoRepo<Direccion>>
  /** La deja de mostrar; las solicitudes pasadas la conservan. */
  quitarDireccion(token: string, direccionId: string): Promise<ResultadoRepo<null>>
  /** Solicitudes del cliente de la sesión, la más reciente primero. */
  misSolicitudes(token: string): Promise<Solicitud[]>

  // ---------- solicitudes ----------

  /**
   * Idempotente: el mismo `idempotencyKey` devuelve siempre la misma solicitud.
   * Con `sesion`, la solicitud queda a nombre del cliente y, si trae `direccionId`,
   * los datos del lugar salen de su dirección guardada (no de lo que mande la pantalla).
   */
  crearSolicitud(input: NuevaSolicitudInput, sesion?: string): Promise<ResultadoRepo<Solicitud>>
  /** Las lecturas nunca traen el QR ni el PIN de llegada. */
  obtenerSolicitud(id: string): Promise<Solicitud | null>
  obtenerPorToken(token: string): Promise<Solicitud | null>
  /** Ordenadas por antigüedad: la más antigua primero. */
  listarSolicitudes(filtro?: FiltroSolicitudes): Promise<Solicitud[]>
  /** Ejecuta una acción de la máquina de estados. Todo o nada. */
  ejecutar(solicitudId: string, accion: AccionInput, actor: Actor): Promise<ResultadoRepo<Solicitud>>
  /** El cliente actúa con su enlace de seguimiento: el enlace identifica al cliente. */
  ejecutarPorToken(token: string, accion: AccionInput): Promise<ResultadoRepo<Solicitud>>
  /**
   * QR y PIN de llegada. Solo para el cliente (con su enlace), solo el día del servicio
   * y solo mientras está asignada. El equipo y el personal no tienen forma de verlos.
   */
  codigosDeLlegada(token: string): Promise<{ contenidoQr: string; pin: string } | null>

  // ---------- clientes (equipo) ----------

  listarClientes(): Promise<Cliente[]>
  obtenerCliente(id: string): Promise<Cliente | null>

  // ---------- personal ----------

  /** Servicios asignados a una persona, con solo lo que necesita saber. */
  serviciosDePersonal(proveedorId: string): Promise<ServicioParaPersonal[]>
  /** Llegada y fin del servicio. Devuelve la vista del personal, nunca la solicitud completa. */
  ejecutarComoPersonal(
    solicitudId: string,
    accion: AccionInput,
    actor: Actor,
  ): Promise<ResultadoRepo<ServicioParaPersonal>>

  listarProveedores(): Promise<Proveedor[]>
  guardarProveedor(p: Proveedor, actor: Actor): Promise<ResultadoRepo<Proveedor>>
  listarUsuarios(): Promise<UsuarioInterno[]>
  guardarUsuario(u: UsuarioInterno, actor: Actor): Promise<ResultadoRepo<UsuarioInterno>>
  listarServicios(): Promise<ServicioCatalogo[]>
  guardarServicio(s: ServicioCatalogo, actor: Actor): Promise<ResultadoRepo<ServicioCatalogo>>

  /** Bitácora de solo lectura, la más reciente primero. */
  bitacora(filtro?: { entidadId?: string }): Promise<EventoBitacora[]>

  /** Avisa cuando cambian los datos (también desde otra pestaña en la demo). */
  suscribir(cb: () => void): () => void
}
