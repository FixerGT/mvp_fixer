import type {
  AccionInput,
  Actor,
  AvisoCliente,
  CalificacionProveedor,
  Cliente,
  ClientePorEquipoInput,
  CodigosLlegada,
  CompletarCuentaInput,
  CrearCuentaInput,
  EnCaminoVisible,
  EtapaPostulacion,
  EventoBitacora,
  Hogar,
  HogarVisible,
  Lector,
  NoLeidosChat,
  NuevaPostulacionInput,
  NuevaSolicitudInput,
  NuevaSolicitudPorEquipoInput,
  NuevoHogarInput,
  PosicionEnCamino,
  PosicionEnCaminoInput,
  Postulacion,
  Proveedor,
  ServicioCatalogo,
  SesionAcceso,
  SolicitarCodigoInput,
  Solicitud,
  UsuarioInterno,
  VerificacionHogar,
  VerificarCodigoInput,
  VerificarHogarInput,
  CambioRecurrencia,
  Favorita,
  NuevaRecurrenciaInput,
  OfertaVisible,
  PerfilPersonal,
  PreferenciaHogar,
  PreferenciaHogarInput,
  Recurrencia,
  TrabajoVisible,
} from '@fixer/domain'
import type {
  AccesoVerificado,
  CandidataVisible,
  CodigoEnviado,
  Conversacion,
  CuentaAcceso,
  ErrorRepo,
  FiltroPostulaciones,
  FiltroSolicitudes,
  FixerRepository,
  MensajeEnviado,
  NuevaOfertaInput,
  RangoFechas,
  RespuestaOfrecimientoInput,
  ResultadoRepo,
} from '../repositorio'

/**
 * `FixerRepository` contra la API (`apps/api`). Las pantallas no cambian: la web elige este o el
 * mock con `NEXT_PUBLIC_FIXER_DATOS`.
 *
 *  - La sesión va en una cookie httpOnly que pone la API: aquí no se ve ni se guarda ningún token
 *    (`fetch` con `credentials: 'include'`).
 *  - El `actor` de los argumentos se ignora: la API lo saca de la sesión.
 *  - Lecturas sin `ResultadoRepo` (p. ej. `obtenerSolicitud`): `null` o `[]` si no hay permiso o
 *    no existe; error (`ErrorHttp`) si falla la red o el servidor.
 *  - `suscribir`: por ahora consultas periódicas (`intervaloMs`) y aviso inmediato después de cada
 *    cambio hecho desde aquí. Fase 3B: eventos del servidor (SSE) en `escucharCambios`.
 */

export interface OpcionesHttp {
  /** Base de la API, p. ej. `http://127.0.0.1:3510` o `/api` si se publica detrás de la web. */
  baseUrl: string
  /** Para pruebas (cookies en memoria) o entornos sin `fetch` global. */
  fetch?: typeof fetch
  /** Cada cuánto se vuelve a consultar mientras alguien escucha. 0 = nunca. Por defecto 15 s. */
  intervaloMs?: number
}

/** Error de una lectura que no devuelve `ResultadoRepo`. */
export class ErrorHttp extends Error {
  constructor(readonly error: ErrorRepo) {
    super(error.mensaje)
    this.name = 'ErrorHttp'
  }
}

type Metodo = 'GET' | 'POST' | 'PUT'

const NO_IMPLEMENTADO = (que: string): ErrorRepo => ({
  codigo: 'NO_IMPLEMENTADO',
  mensaje: `Todavía no está listo en el servidor: ${que}. Llega en la siguiente entrega.`,
})

const SIN_RED: ErrorRepo = {
  codigo: 'ERROR_SERVIDOR',
  mensaje: 'No pudimos conectar con Fixer. Revisa tu conexión e intenta de nuevo.',
}

/** Códigos con los que una lectura simple responde `null`/`[]` en lugar de fallar. */
const NO_VISIBLE = new Set<ErrorRepo['codigo']>(['SIN_SESION', 'SIN_PERMISO', 'NO_ENCONTRADA'])

const q = (v: string) => encodeURIComponent(v)

export class HttpRepository implements FixerRepository {
  private readonly base: string
  private readonly hacerFetch: typeof fetch
  private readonly intervaloMs: number
  private escuchas = new Set<() => void>()
  private temporizador: ReturnType<typeof setInterval> | null = null

  constructor(op: OpcionesHttp) {
    this.base = op.baseUrl.replace(/\/+$/, '')
    this.hacerFetch = op.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a))
    this.intervaloMs = op.intervaloMs ?? 15_000
  }

  // ---------- transporte ----------

  private async pedir<T>(
    metodo: Metodo,
    ruta: string,
    cuerpo?: unknown,
  ): Promise<ResultadoRepo<T>> {
    let res: Response
    try {
      res = await this.hacerFetch(`${this.base}${ruta}`, {
        method: metodo,
        credentials: 'include',
        headers:
          metodo === 'GET'
            ? { Accept: 'application/json' }
            : { Accept: 'application/json', 'Content-Type': 'application/json' },
        ...(metodo === 'GET' ? {} : { body: JSON.stringify(cuerpo ?? {}) }),
      })
    } catch {
      return { ok: false, error: SIN_RED }
    }
    let datos: unknown
    try {
      datos = await res.json()
    } catch {
      return { ok: false, error: SIN_RED }
    }
    if (datos && typeof datos === 'object' && 'ok' in datos) return datos as ResultadoRepo<T>
    return { ok: false, error: SIN_RED }
  }

  /** Cambio: devuelve el `ResultadoRepo` tal cual y avisa a quien escucha si salió bien. */
  private async cambiar<T>(
    metodo: 'POST' | 'PUT',
    ruta: string,
    cuerpo?: unknown,
  ): Promise<ResultadoRepo<T>> {
    const r = await this.pedir<T>(metodo, ruta, cuerpo)
    if (r.ok) this.avisar()
    return r
  }

  /** Lectura simple: `vacio` si no le toca verlo; error si falla la red o el servidor. */
  private async leer<T>(ruta: string, vacio: T): Promise<T> {
    const r = await this.pedir<T>('GET', ruta)
    if (r.ok) return r.valor
    if (NO_VISIBLE.has(r.error.codigo)) return vacio
    throw new ErrorHttp(r.error)
  }

  // ---------- suscripción (consultas periódicas; SSE en la fase 3B) ----------

  private avisar() {
    for (const cb of this.escuchas) cb()
  }

  suscribir(cb: () => void): () => void {
    this.escuchas.add(cb)
    if (!this.temporizador && this.intervaloMs > 0) {
      this.temporizador = setInterval(() => this.avisar(), this.intervaloMs)
    }
    return () => {
      this.escuchas.delete(cb)
      if (!this.escuchas.size && this.temporizador) {
        clearInterval(this.temporizador)
        this.temporizador = null
      }
    }
  }

  /** En http no hay datos de prueba que borrar en el navegador: solo se vuelve a leer. */
  reiniciar(): void {
    this.avisar()
  }

  // ---------- acceso ----------

  solicitarCodigo(input: SolicitarCodigoInput) {
    return this.pedir<CodigoEnviado>('POST', '/v1/acceso/codigo', input)
  }

  async verificarCodigo(input: VerificarCodigoInput) {
    return this.cambiar<AccesoVerificado>('POST', '/v1/acceso/verificar', input)
  }

  crearCuentaCliente(input: CrearCuentaInput & { primerHogar: NuevoHogarInput }) {
    return this.cambiar<{ cliente: Cliente; sesion: SesionAcceso }>(
      'POST',
      '/v1/acceso/alta',
      input,
    )
  }

  async cerrarSesion(_token?: string): Promise<void> {
    await this.cambiar<null>('POST', '/v1/acceso/salir', {})
  }

  /** Solo http: la sesión de la cookie, o null. Sirve para saber si la cookie sigue viva. */
  async sesionActual(): Promise<{ sesion: SesionAcceso; cuenta: CuentaAcceso } | null> {
    return this.leer('/v1/acceso/sesion', null)
  }

  // ---------- solicitudes ----------

  crearSolicitud(input: NuevaSolicitudInput, _actor: Actor) {
    return this.cambiar<Solicitud>('POST', '/v1/solicitudes', input)
  }

  obtenerSolicitud(id: string) {
    return this.leer<Solicitud | null>(`/v1/solicitudes/${q(id)}`, null)
  }

  obtenerPorToken(token: string) {
    return this.leer<Solicitud | null>(`/v1/seguimiento/${q(token)}`, null)
  }

  listarSolicitudes(filtro: FiltroSolicitudes = {}) {
    const p = new URLSearchParams()
    if (filtro.estados?.length) p.set('estados', filtro.estados.join(','))
    if (filtro.texto?.trim()) p.set('texto', filtro.texto.trim())
    const qs = p.toString()
    return this.leer<Solicitud[]>(`/v1/solicitudes${qs ? `?${qs}` : ''}`, [])
  }

  ejecutar(solicitudId: string, accion: AccionInput, _actor: Actor) {
    return this.cambiar<Solicitud>('POST', `/v1/solicitudes/${q(solicitudId)}/acciones`, accion)
  }

  listarSolicitudesDeCliente(clienteId: string) {
    return this.leer<Solicitud[]>(`/v1/clientes/${q(clienteId)}/solicitudes`, [])
  }

  listarServiciosDeProveedor(proveedorId: string, rango: RangoFechas) {
    const p = new URLSearchParams({ desde: rango.desde, hasta: rango.hasta })
    return this.leer<Solicitud[]>(`/v1/proveedores/${q(proveedorId)}/servicios?${p}`, [])
  }

  obtenerServicioParaProveedor(solicitudId: string, proveedorId: string) {
    return this.leer<Solicitud | null>(
      `/v1/proveedores/${q(proveedorId)}/servicios/${q(solicitudId)}`,
      null,
    )
  }

  codigosDeLlegada(solicitudId: string, _actor: Actor) {
    return this.leer<CodigosLlegada | null>(
      `/v1/solicitudes/${q(solicitudId)}/codigos-llegada`,
      null,
    )
  }

  // ---------- catálogo, equipo y bitácora ----------

  listarServicios() {
    return this.leer<ServicioCatalogo[]>('/v1/servicios', [])
  }
  guardarServicio(s: ServicioCatalogo, _actor: Actor) {
    return this.cambiar<ServicioCatalogo>('PUT', `/v1/servicios/${q(s.id)}`, s)
  }
  listarProveedores() {
    return this.leer<Proveedor[]>('/v1/proveedores', [])
  }
  guardarProveedor(p: Proveedor, _actor: Actor) {
    return this.cambiar<Proveedor>('PUT', `/v1/proveedores/${q(p.id)}`, p)
  }
  listarUsuarios() {
    return this.leer<UsuarioInterno[]>('/v1/usuarios', [])
  }
  guardarUsuario(u: UsuarioInterno, _actor: Actor) {
    return this.cambiar<UsuarioInterno>('PUT', `/v1/usuarios/${q(u.id)}`, u)
  }
  bitacora(filtro: { entidadId?: string } = {}) {
    const qs = filtro.entidadId ? `?entidadId=${q(filtro.entidadId)}` : ''
    return this.leer<EventoBitacora[]>(`/v1/bitacora${qs}`, [])
  }

  // ---------- clientes y casas ----------

  buscarClientes(texto?: string) {
    const qs = texto?.trim() ? `?texto=${q(texto.trim())}` : ''
    return this.leer<Cliente[]>(`/v1/clientes${qs}`, [])
  }
  obtenerCliente(id: string) {
    return this.leer<Cliente | null>(`/v1/clientes/${q(id)}`, null)
  }
  listarHogares(clienteId: string) {
    return this.leer<Hogar[]>(`/v1/clientes/${q(clienteId)}/hogares`, [])
  }
  guardarHogar(h: Hogar, _actor: Actor) {
    return this.cambiar<Hogar>('PUT', `/v1/hogares/${q(h.id)}`, h)
  }
  archivarHogar(id: string, _actor: Actor) {
    return this.cambiar<Hogar>('POST', `/v1/hogares/${q(id)}/archivar`, {})
  }
  obtenerHogarPara(hogarId: string, solicitudId: string | null, _lector: Lector) {
    const qs = solicitudId ? `?solicitudId=${q(solicitudId)}` : ''
    return this.leer<HogarVisible | null>(`/v1/hogares/${q(hogarId)}${qs}`, null)
  }
  verificarHogar(hogarId: string, input: VerificarHogarInput, _actor: Actor) {
    return this.cambiar<VerificacionHogar>('POST', `/v1/hogares/${q(hogarId)}/verificacion`, input)
  }
  verificacionHogar(hogarId: string) {
    return this.leer<VerificacionHogar | null>(`/v1/hogares/${q(hogarId)}/verificacion`, null)
  }

  // ---------- fase 3B: todavía no están en el servidor ----------
  // Los que devuelven `ResultadoRepo` responden NO_IMPLEMENTADO; los demás lanzan `ErrorHttp`
  // con ese código. Lista y plan en docs/estado-actual.md.

  async crearPostulacion(_input: NuevaPostulacionInput): Promise<ResultadoRepo<Postulacion>> {
    return { ok: false, error: NO_IMPLEMENTADO('postulaciones') }
  }
  async listarPostulaciones(_filtro?: FiltroPostulaciones): Promise<Postulacion[]> {
    throw new ErrorHttp(NO_IMPLEMENTADO('postulaciones'))
  }
  async obtenerPostulacion(_id: string): Promise<Postulacion | null> {
    throw new ErrorHttp(NO_IMPLEMENTADO('postulaciones'))
  }
  async moverPostulacion(
    _id: string,
    _etapa: EtapaPostulacion,
    _actor: Actor,
    _opciones?: { nota?: string; motivoRechazo?: string },
  ): Promise<ResultadoRepo<Postulacion>> {
    return { ok: false, error: NO_IMPLEMENTADO('postulaciones') }
  }
  async agregarNotaPostulacion(
    _id: string,
    _texto: string,
    _actor: Actor,
  ): Promise<ResultadoRepo<Postulacion>> {
    return { ok: false, error: NO_IMPLEMENTADO('postulaciones') }
  }

  async listarMensajes(_solicitudId: string, _actor: Actor): Promise<ResultadoRepo<Conversacion>> {
    return { ok: false, error: NO_IMPLEMENTADO('chat') }
  }
  async enviarMensaje(
    _solicitudId: string,
    _texto: string,
    _actor: Actor,
  ): Promise<ResultadoRepo<MensajeEnviado>> {
    return { ok: false, error: NO_IMPLEMENTADO('chat') }
  }
  async marcarLeidos(_solicitudId: string, _actor: Actor): Promise<void> {
    throw new ErrorHttp(NO_IMPLEMENTADO('chat'))
  }
  async noLeidos(_actor: Actor): Promise<NoLeidosChat> {
    throw new ErrorHttp(NO_IMPLEMENTADO('chat'))
  }

  async crearClientePorEquipo(
    _input: ClientePorEquipoInput,
    _actor: Actor,
  ): Promise<ResultadoRepo<Cliente>> {
    return { ok: false, error: NO_IMPLEMENTADO('clientes que llaman por teléfono') }
  }
  async crearSolicitudPorEquipo(
    _input: NuevaSolicitudPorEquipoInput,
    _actor: Actor,
  ): Promise<ResultadoRepo<Solicitud>> {
    return { ok: false, error: NO_IMPLEMENTADO('solicitudes por teléfono') }
  }
  async completarCuentaCliente(
    _clienteId: string,
    _input: CompletarCuentaInput,
    _actor: Actor,
  ): Promise<ResultadoRepo<Cliente>> {
    return { ok: false, error: NO_IMPLEMENTADO('completar la cuenta') }
  }

  async actualizarPosicion(
    _solicitudId: string,
    _posicion: PosicionEnCaminoInput,
    _actor: Actor,
  ): Promise<ResultadoRepo<PosicionEnCamino>> {
    return { ok: false, error: NO_IMPLEMENTADO('ubicación en camino') }
  }
  async posicionEnCamino(_solicitudId: string, _lector: Lector): Promise<EnCaminoVisible | null> {
    throw new ErrorHttp(NO_IMPLEMENTADO('ubicación en camino'))
  }

  // ---------- «Fixer elige» y «Con ofertas»: la API llega en una tanda posterior ----------

  async listarTrabajosCerca(_actor: Actor): Promise<TrabajoVisible[]> {
    throw new ErrorHttp(NO_IMPLEMENTADO('trabajos cerca'))
  }
  async listarOfrecimientos(_actor: Actor): Promise<TrabajoVisible[]> {
    throw new ErrorHttp(NO_IMPLEMENTADO('servicios ofrecidos'))
  }
  async ofertar(
    _solicitudId: string,
    _input: NuevaOfertaInput,
    _actor: Actor,
  ): Promise<ResultadoRepo<TrabajoVisible>> {
    return { ok: false, error: NO_IMPLEMENTADO('ofertas') }
  }
  async retirarOferta(
    _solicitudId: string,
    _ofertaId: string,
    _actor: Actor,
  ): Promise<ResultadoRepo<TrabajoVisible>> {
    return { ok: false, error: NO_IMPLEMENTADO('ofertas') }
  }
  async responderOfrecimiento(
    _solicitudId: string,
    _input: RespuestaOfrecimientoInput,
    _actor: Actor,
  ): Promise<ResultadoRepo<{ asignada: boolean }>> {
    return { ok: false, error: NO_IMPLEMENTADO('servicios ofrecidos') }
  }
  async listarOfertas(_solicitudId: string, _actor: Actor): Promise<ResultadoRepo<OfertaVisible[]>> {
    return { ok: false, error: NO_IMPLEMENTADO('ofertas') }
  }
  async candidatasParaOfrecer(
    _solicitudId: string,
    _actor: Actor,
  ): Promise<ResultadoRepo<CandidataVisible[]>> {
    return { ok: false, error: NO_IMPLEMENTADO('servicios ofrecidos') }
  }
  async perfilesPersonal(_ids: string[]): Promise<PerfilPersonal[]> {
    throw new ErrorHttp(NO_IMPLEMENTADO('perfil del personal'))
  }

  // ---------- pedir en 1 toque: la API llega en una tanda posterior ----------

  async listarPreferenciasHogar(_clienteId: string): Promise<PreferenciaHogar[]> {
    throw new ErrorHttp(NO_IMPLEMENTADO('limpieza de siempre'))
  }
  async guardarPreferenciaHogar(
    _hogarId: string,
    _input: PreferenciaHogarInput,
    _actor: Actor,
  ): Promise<ResultadoRepo<PreferenciaHogar>> {
    return { ok: false, error: NO_IMPLEMENTADO('limpieza de siempre') }
  }
  async listarFavoritas(_clienteId: string): Promise<Favorita[]> {
    throw new ErrorHttp(NO_IMPLEMENTADO('favoritas'))
  }
  async marcarFavorita(_proveedorId: string, _actor: Actor): Promise<ResultadoRepo<Favorita[]>> {
    return { ok: false, error: NO_IMPLEMENTADO('favoritas') }
  }
  async quitarFavorita(_proveedorId: string, _actor: Actor): Promise<ResultadoRepo<Favorita[]>> {
    return { ok: false, error: NO_IMPLEMENTADO('favoritas') }
  }
  async crearRecurrencia(
    _input: NuevaRecurrenciaInput,
    _actor: Actor,
  ): Promise<ResultadoRepo<Recurrencia>> {
    return { ok: false, error: NO_IMPLEMENTADO('limpiezas fijas') }
  }
  async listarRecurrencias(_clienteId: string): Promise<Recurrencia[]> {
    throw new ErrorHttp(NO_IMPLEMENTADO('limpiezas fijas'))
  }
  async cambiarRecurrencia(
    _id: string,
    _cambio: CambioRecurrencia,
    _actor: Actor,
  ): Promise<ResultadoRepo<Recurrencia>> {
    return { ok: false, error: NO_IMPLEMENTADO('limpiezas fijas') }
  }
  // Autoservicio del cliente. Cancelar, cambiar la fecha, calificar y propina ya van por
  // `ejecutar` (la API usa `aplicar()` del dominio); avisos y calificación del personal, no.
  async listarAvisos(_actor: Actor): Promise<AvisoCliente[]> {
    throw new ErrorHttp(NO_IMPLEMENTADO('avisos'))
  }
  async marcarAvisosLeidos(_ids: readonly string[] | 'todos', _actor: Actor): Promise<void> {
    throw new ErrorHttp(NO_IMPLEMENTADO('avisos'))
  }
  async calificacionProveedor(_proveedorId: string): Promise<CalificacionProveedor> {
    throw new ErrorHttp(NO_IMPLEMENTADO('calificación del personal'))
  }
}

/** Métodos del contrato que el servidor todavía no tiene (fase 3B). Se documentan y se prueban. */
export const METODOS_NO_IMPLEMENTADOS = [
  'crearPostulacion',
  'listarPostulaciones',
  'obtenerPostulacion',
  'moverPostulacion',
  'agregarNotaPostulacion',
  'listarMensajes',
  'enviarMensaje',
  'marcarLeidos',
  'noLeidos',
  'crearClientePorEquipo',
  'crearSolicitudPorEquipo',
  'completarCuentaCliente',
  'actualizarPosicion',
  'posicionEnCamino',
  'listarTrabajosCerca',
  'listarOfrecimientos',
  'ofertar',
  'retirarOferta',
  'responderOfrecimiento',
  'listarOfertas',
  'candidatasParaOfrecer',
  'perfilesPersonal',
  'listarPreferenciasHogar',
  'guardarPreferenciaHogar',
  'listarFavoritas',
  'marcarFavorita',
  'quitarFavorita',
  'crearRecurrencia',
  'listarRecurrencias',
  'cambiarRecurrencia',
  'listarAvisos',
  'marcarAvisosLeidos',
  'calificacionProveedor',
] as const satisfies readonly (keyof FixerRepository)[]
