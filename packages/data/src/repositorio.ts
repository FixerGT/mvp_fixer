import type {
  AccionInput,
  Cliente,
  CrearCuentaInput,
  EtapaPostulacion,
  IniciarSesionClienteInput,
  NuevaPostulacionInput,
  Postulacion,
  Propiedad,
  Actor,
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
  | ErrorRegla
  | { codigo: 'DATOS_INVALIDOS'; mensaje: string; campos: Record<string, string> }
  | { codigo: 'NO_ENCONTRADA'; mensaje: string }

export type ResultadoRepo<T> = { ok: true; valor: T } | { ok: false; error: ErrorRepo }

export interface FiltroPostulaciones {
  etapas?: EtapaPostulacion[]
  texto?: string
}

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
  /** Idempotente: el mismo `idempotencyKey` devuelve siempre la misma solicitud. */
  crearSolicitud(input: NuevaSolicitudInput): Promise<ResultadoRepo<Solicitud>>
  obtenerSolicitud(id: string): Promise<Solicitud | null>
  obtenerPorToken(token: string): Promise<Solicitud | null>
  /** Ordenadas por antigüedad: la más antigua primero. */
  listarSolicitudes(filtro?: FiltroSolicitudes): Promise<Solicitud[]>
  /** Ejecuta una acción de la máquina de estados. Todo o nada. */
  ejecutar(solicitudId: string, accion: AccionInput, actor: Actor): Promise<ResultadoRepo<Solicitud>>

  listarProveedores(): Promise<Proveedor[]>
  guardarProveedor(p: Proveedor, actor: Actor): Promise<ResultadoRepo<Proveedor>>
  listarUsuarios(): Promise<UsuarioInterno[]>
  guardarUsuario(u: UsuarioInterno, actor: Actor): Promise<ResultadoRepo<UsuarioInterno>>
  listarServicios(): Promise<ServicioCatalogo[]>
  guardarServicio(s: ServicioCatalogo, actor: Actor): Promise<ResultadoRepo<ServicioCatalogo>>

  /** Bitácora de solo lectura, la más reciente primero. */
  bitacora(filtro?: { entidadId?: string }): Promise<EventoBitacora[]>

  // ---------- postulaciones (personas que quieren trabajar con Fixer) ----------
  /** Pública (sin sesión). Idempotente por `idempotencyKey`. Devuelve la postulación con su `referencia`. */
  crearPostulacion(input: NuevaPostulacionInput): Promise<ResultadoRepo<Postulacion>>
  /** La más reciente primero. */
  listarPostulaciones(filtro?: FiltroPostulaciones): Promise<Postulacion[]>
  obtenerPostulacion(id: string): Promise<Postulacion | null>
  /** Mueve de etapa según las reglas del dominio. Al pasar a "aprobada" crea el Proveedor y llena `proveedorId`. */
  moverPostulacion(
    id: string,
    etapa: EtapaPostulacion,
    actor: Actor,
    opciones?: { nota?: string; motivoRechazo?: string },
  ): Promise<ResultadoRepo<Postulacion>>
  agregarNotaPostulacion(id: string, texto: string, actor: Actor): Promise<ResultadoRepo<Postulacion>>

  // ---------- clientes y "Mi hogar" ----------
  listarClientes(): Promise<Cliente[]>
  obtenerCliente(id: string): Promise<Cliente | null>
  /** Propiedades del cliente, la más antigua primero. */
  listarPropiedades(clienteId: string): Promise<Propiedad[]>
  guardarPropiedad(p: Propiedad, actor: Actor): Promise<ResultadoRepo<Propiedad>>
  /** Solicitudes del cliente (por su teléfono), la más reciente primero. */
  listarSolicitudesDeCliente(clienteId: string): Promise<Solicitud[]>

  /** Crea cuenta de cliente en la demo; falla si el teléfono ya está registrado. */
  crearCuentaCliente(input: CrearCuentaInput): Promise<ResultadoRepo<Cliente>>
  iniciarSesionCliente(input: IniciarSesionClienteInput): Promise<ResultadoRepo<Cliente>>
  /** PIN de demostración documentado en dominio (`PIN_DEMO_EQUIPO`). */
  iniciarSesionEquipo(usuarioId: string, pin: string): Promise<ResultadoRepo<UsuarioInterno>>

  /** Avisa cuando cambian los datos (también desde otra pestaña en la demo). */
  suscribir(cb: () => void): () => void
}
