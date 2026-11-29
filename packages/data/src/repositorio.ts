import type {
  AccionInput,
  Actor,
  Cliente,
  CrearCuentaInput,
  EtapaPostulacion,
  Hogar,
  HogarVisible,
  IniciarSesionClienteInput,
  IniciarSesionProveedorInput,
  Lector,
  NuevoHogarInput,
  NuevaPostulacionInput,
  Postulacion,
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

export interface RangoFechas {
  desde: string
  hasta: string
}

/**
 * Contrato único de acceso a datos. Lo implementan:
 *  - `MockRepository` (demo, en el navegador)
 *  - `HttpRepository` (fase 2, contra la API)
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

  crearCuentaCliente(input: CrearCuentaInput & { primerHogar: NuevoHogarInput }): Promise<ResultadoRepo<Cliente>>
  iniciarSesionCliente(input: IniciarSesionClienteInput): Promise<ResultadoRepo<Cliente>>
  iniciarSesionEquipo(usuarioId: string, pin: string): Promise<ResultadoRepo<UsuarioInterno>>

  pedirCodigoProveedor(telefono: string): Promise<{ ok: true } | { ok: false; error: ErrorRepo }>
  iniciarSesionProveedor(input: IniciarSesionProveedorInput): Promise<ResultadoRepo<Proveedor>>

  listarServiciosDeProveedor(proveedorId: string, rango: RangoFechas): Promise<Solicitud[]>
  obtenerServicioParaProveedor(solicitudId: string, proveedorId: string): Promise<Solicitud | null>

  listarSolicitudesDeCliente(clienteId: string): Promise<Solicitud[]>

  suscribir(cb: () => void): () => void
}