import type {
  TipoCuenta,
  AccionInput,
  Actor,
  AvisoCliente,
  CalificacionProveedor,
  AvisoEnBandeja,
  Cliente,
  ClientePorEquipoInput,
  CodigosLlegada,
  CompletarCuentaInput,
  CrearCuentaInput,
  DatosEventoCalendario,
  EstadoPostulacionPropio,
  EnCaminoVisible,
  EtapaPostulacion,
  EventoBitacora,
  FotoServicio,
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
  PuntoVerificacion,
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
  Disponibilidad,
  DisponibilidadInput,
  Ganancias,
  CalendarioDespacho,
  FichaCliente,
  FiltroReporte,
  ReporteOperacion,
  Credito,
  DatosFactura,
  EntradaListaEspera,
  Factura,
  Liquidacion,
  PagoPersonal,
  Queja,
  Tarifario,
} from '@fixer/domain'
import type {
  AccesoVerificado,
  ConversacionEnLista,
  DetalleConversacion,
  EntradaWhatsapp,
  EstadoEntradaWhatsapp,
  AgendaPersonal,
  CalificacionesPersonal,
  CandidataVisible,
  ArchivoSubido,
  CodigoEnviado,
  Conversacion,
  CuentaAcceso,
  ErrorRepo,
  FiltroPostulaciones,
  FiltroSolicitudes,
  FixerRepository,
  GuardarMisDatosInput,
  MensajeEnviado,
  MisDatos,
  NuevaOfertaInput,
  RangoFechas,
  RespuestaOfrecimientoInput,
  ResultadoRepo,
  SubirArchivoInput,
  SugerenciaVisible,
} from '../repositorio'
import { blobDeDataUrl } from './data-url'
import { EventosServidor, type CrearFuenteEventos } from './eventos'

/**
 * `FixerRepository` contra la API (`apps/api`). Las pantallas no cambian: la web elige este o el
 * mock con `NEXT_PUBLIC_FIXER_DATOS`.
 *
 *  - La sesión va en una cookie httpOnly que pone la API: aquí no se ve ni se guarda ningún token
 *    (`fetch` con `credentials: 'include'`).
 *  - El `actor` de los argumentos se ignora: la API lo saca de la sesión.
 *  - Lecturas sin `ResultadoRepo` (p. ej. `obtenerSolicitud`): `null` o `[]` si no hay permiso o
 *    no existe; error (`ErrorHttp`) si falla la red o el servidor.
 *  - Archivos: las fotos que llegan como data URL (la miniatura del teléfono) se suben antes de
 *    mandar la acción, y la acción lleva solo la referencia (`archivoId`). Al leer, la API pone en
 *    `miniatura` un enlace que vence.
 *  - `suscribir`: eventos del servidor (SSE en `/v1/eventos`) con reconexión; si no hay SSE o se
 *    corta, consultas periódicas (`intervaloMs`). Más un aviso inmediato después de cada cambio
 *    hecho desde aquí.
 */

export interface OpcionesHttp {
  /** Base de la API, p. ej. `http://127.0.0.1:3510` o `/api` si se publica detrás de la web. */
  baseUrl: string
  /** Para pruebas (cookies en memoria) o entornos sin `fetch` global. */
  fetch?: typeof fetch
  /**
   * Cada cuánto se vuelve a consultar mientras alguien escucha y no hay eventos del servidor.
   * 0 = nunca. Por defecto 15 s. Con los eventos conectados, cada cuatro veces eso.
   */
  intervaloMs?: number
  /**
   * Eventos del servidor (SSE). Por defecto se usan si el navegador tiene `EventSource`.
   * `false` los apaga; una función crea la conexión (pruebas).
   */
  eventos?: boolean | CrearFuenteEventos
  /**
   * Solo pruebas de navegador: la hora que debe usar la API en lugar de la real. La API la ignora
   * salvo que corra en modo de pruebas (`FIXER_MODO_PRUEBAS=1`, solo en desarrollo).
   */
  reloj?: () => string | null | undefined
}

/** Error de una lectura que no devuelve `ResultadoRepo`. */
export class ErrorHttp extends Error {
  constructor(readonly error: ErrorRepo) {
    super(error.mensaje)
    this.name = 'ErrorHttp'
  }
}

type Metodo = 'GET' | 'POST' | 'PUT'

const SIN_RED: ErrorRepo = {
  codigo: 'ERROR_SERVIDOR',
  mensaje: 'No pudimos conectar con Fixer. Revisa tu conexión e intenta de nuevo.',
}

/** Códigos con los que una lectura simple responde `null`/`[]` en lugar de fallar. */
const NO_VISIBLE = new Set<ErrorRepo['codigo']>(['SIN_SESION', 'SIN_PERMISO', 'NO_ENCONTRADA'])

const SIN_NO_LEIDOS: NoLeidosChat = { total: 0, porSolicitud: {} }

const q = (v: string) => encodeURIComponent(v)

/** Rutas de acceso: al cambiar la sesión hay que reconectar los eventos con la cookie nueva. */
const RUTAS_DE_SESION = ['/v1/acceso/verificar', '/v1/acceso/alta', '/v1/acceso/salir']

export class HttpRepository implements FixerRepository {
  private readonly base: string
  private readonly hacerFetch: typeof fetch
  private readonly intervaloMs: number
  private readonly reloj: OpcionesHttp['reloj']
  private readonly eventos: EventosServidor | null
  private escuchas = new Set<() => void>()
  private temporizador: ReturnType<typeof setInterval> | null = null
  private intervaloActual = 0

  constructor(op: OpcionesHttp) {
    this.base = op.baseUrl.replace(/\/+$/, '')
    this.hacerFetch = op.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a))
    this.intervaloMs = op.intervaloMs ?? 15_000
    this.reloj = op.reloj
    this.eventos = EventosServidor.crear(`${this.base}/v1/eventos`, op.eventos ?? true, {
      alCambio: () => this.avisar(),
      alConectar: () => this.ajustarSondeo(),
      alCortar: () => this.ajustarSondeo(),
    })
  }

  // ---------- transporte ----------

  private cabeceras(extra: Record<string, string>): Record<string, string> {
    const hora = this.reloj?.()
    return { Accept: 'application/json', ...extra, ...(hora ? { 'X-Fixer-Reloj': hora } : {}) }
  }

  private async pedir<T>(
    metodo: Metodo,
    ruta: string,
    cuerpo?: unknown,
    binario?: { datos: Blob; tipo: string },
  ): Promise<ResultadoRepo<T>> {
    let res: Response
    try {
      res = await this.hacerFetch(`${this.base}${ruta}`, {
        method: metodo,
        credentials: 'include',
        headers: this.cabeceras(
          metodo === 'GET'
            ? {}
            : { 'Content-Type': binario ? binario.tipo : 'application/json' },
        ),
        ...(metodo === 'GET'
          ? {}
          : { body: binario ? binario.datos : JSON.stringify(cuerpo ?? {}) }),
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
    if (r.ok) {
      if (RUTAS_DE_SESION.includes(ruta)) this.eventos?.reconectar()
      this.avisar()
    }
    return r
  }

  /** Lectura simple: `vacio` si no le toca verlo; error si falla la red o el servidor. */
  private async leer<T>(ruta: string, vacio: T): Promise<T> {
    const r = await this.pedir<T>('GET', ruta)
    if (r.ok) return r.valor
    if (NO_VISIBLE.has(r.error.codigo)) return vacio
    throw new ErrorHttp(r.error)
  }

  // ---------- suscripción: eventos del servidor y, de respaldo, consultas periódicas ----------

  private avisar() {
    for (const cb of this.escuchas) cb()
  }

  /** Sin eventos: cada `intervaloMs`. Con eventos: cada cuatro veces eso, por si se pierde uno. */
  private ajustarSondeo() {
    const deseado =
      this.escuchas.size && this.intervaloMs > 0
        ? this.eventos?.conectado
          ? this.intervaloMs * 4
          : this.intervaloMs
        : 0
    if (deseado === this.intervaloActual) return
    if (this.temporizador) clearInterval(this.temporizador)
    this.temporizador = deseado ? setInterval(() => this.avisar(), deseado) : null
    this.intervaloActual = deseado
  }

  suscribir(cb: () => void): () => void {
    this.escuchas.add(cb)
    this.eventos?.abrir()
    this.ajustarSondeo()
    return () => {
      this.escuchas.delete(cb)
      if (!this.escuchas.size) this.eventos?.cerrar()
      this.ajustarSondeo()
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

  iniciarEntradaWhatsapp(input: { tipo: TipoCuenta; telefono: string }) {
    return this.cambiar<EntradaWhatsapp>('POST', '/v1/acceso/whatsapp', input)
  }

  consultarEntradaWhatsapp(input: { retoId: string; reclamo: string; totp?: string }) {
    return this.cambiar<EstadoEntradaWhatsapp>('POST', '/v1/acceso/whatsapp/consultar', input)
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

  obtenerMisDatos(_actor: Actor) {
    return this.leer<MisDatos | null>('/v1/cuenta', null)
  }

  guardarMisDatos(input: GuardarMisDatosInput, _actor: Actor) {
    return this.cambiar<MisDatos>('PUT', '/v1/cuenta', input)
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

  async ejecutar(solicitudId: string, accion: AccionInput, _actor: Actor) {
    const lista = await this.conFotosSubidas(solicitudId, accion)
    if (!lista.ok) return lista
    return this.cambiar<Solicitud>(
      'POST',
      `/v1/solicitudes/${q(solicitudId)}/acciones`,
      lista.valor,
    )
  }

  /**
   * La foto de la llegada o del servicio llega como miniatura en data URL (la arma el teléfono).
   * Se sube primero al almacén de archivos y la acción viaja solo con la referencia.
   */
  private async conFotosSubidas(
    solicitudId: string,
    accion: AccionInput,
  ): Promise<ResultadoRepo<AccionInput>> {
    if (accion.tipo !== 'registrar_llegada' && accion.tipo !== 'subir_foto') {
      return { ok: true, valor: accion }
    }
    const foto = accion.foto as FotoServicio
    if (foto.archivoId || !foto.miniatura.startsWith('data:')) return { ok: true, valor: accion }
    const blob = blobDeDataUrl(foto.miniatura)
    if (!blob) {
      const mensaje = 'No pudimos leer la foto. Tómala otra vez.'
      return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje, campos: { foto: mensaje } } }
    }
    const extension = blob.type === 'image/webp' ? 'webp' : 'jpg'
    const subido = await this.subirArchivo({
      proposito: 'foto_servicio',
      archivo: blob,
      nombre: `${foto.momento}-${foto.id}.${extension}`,
      solicitudId,
    })
    if (!subido.ok) return subido
    return {
      ok: true,
      valor: { ...accion, foto: { ...foto, miniatura: '', archivoId: subido.valor.archivoId } },
    }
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

  // ---------- el equipo pide a nombre de un cliente que llamó ----------

  crearClientePorEquipo(input: ClientePorEquipoInput, _actor: Actor) {
    return this.cambiar<Cliente>('POST', '/v1/clientes', input)
  }
  crearSolicitudPorEquipo(input: NuevaSolicitudPorEquipoInput, _actor: Actor) {
    return this.cambiar<Solicitud>('POST', '/v1/solicitudes/por-equipo', input)
  }
  completarCuentaCliente(clienteId: string, input: CompletarCuentaInput, _actor: Actor) {
    return this.cambiar<Cliente>('POST', `/v1/clientes/${q(clienteId)}/completar`, input)
  }

  // ---------- postulaciones ----------

  crearPostulacion(input: NuevaPostulacionInput) {
    return this.cambiar<Postulacion>('POST', '/v1/postulaciones', input)
  }
  listarPostulaciones(filtro: FiltroPostulaciones = {}) {
    const p = new URLSearchParams()
    if (filtro.etapas?.length) p.set('etapas', filtro.etapas.join(','))
    if (filtro.texto?.trim()) p.set('texto', filtro.texto.trim())
    const qs = p.toString()
    return this.leer<Postulacion[]>(`/v1/postulaciones${qs ? `?${qs}` : ''}`, [])
  }
  obtenerPostulacion(id: string) {
    return this.leer<Postulacion | null>(`/v1/postulaciones/${q(id)}`, null)
  }
  moverPostulacion(
    id: string,
    etapa: EtapaPostulacion,
    _actor: Actor,
    opciones: { nota?: string; motivoRechazo?: string } = {},
  ) {
    return this.cambiar<Postulacion>('POST', `/v1/postulaciones/${q(id)}/etapa`, {
      etapa,
      ...opciones,
    })
  }
  exportarMisDatos(_actor: Actor) {
    return this.pedir<Record<string, unknown>>('GET', '/v1/cuenta/exportar')
  }
  listarConversaciones(_actor: Actor) {
    return this.pedir<ConversacionEnLista[]>('GET', '/v1/sofia/conversaciones')
  }
  obtenerConversacion(id: string, _actor: Actor) {
    return this.pedir<DetalleConversacion>('GET', `/v1/sofia/conversaciones/${q(id)}`)
  }
  tomarConversacion(id: string, _actor: Actor) {
    return this.cambiar<{ estado: string }>('POST', `/v1/sofia/conversaciones/${q(id)}/tomar`, {})
  }
  devolverConversacionASofia(id: string, _actor: Actor) {
    return this.cambiar<{ estado: string }>('POST', `/v1/sofia/conversaciones/${q(id)}/devolver`, {})
  }
  cerrarConversacion(id: string, _actor: Actor) {
    return this.cambiar<{ estado: string }>('POST', `/v1/sofia/conversaciones/${q(id)}/cerrar`, {})
  }
  responderConversacion(id: string, texto: string, _actor: Actor) {
    return this.cambiar<{ enviado: true; conPlantilla: boolean }>('POST', `/v1/sofia/conversaciones/${q(id)}/responder`, { texto })
  }
  estadoSegundoPaso(_actor: Actor) {
    return this.pedir<{ activo: boolean; obligatorio?: boolean }>('GET', '/v1/cuenta/totp')
  }
  iniciarSegundoPaso(_actor: Actor) {
    return this.cambiar<{ secreto: string; otpauth: string }>('POST', '/v1/cuenta/totp/iniciar', {})
  }
  confirmarSegundoPaso(_actor: Actor, codigo: string) {
    return this.cambiar<{ activo: true }>('POST', '/v1/cuenta/totp/confirmar', { codigo })
  }
  borrarMiCuenta(_actor: Actor) {
    return this.cambiar<{ borrada: true }>('POST', '/v1/cuenta/borrar', { confirmar: true })
  }
  decidirVerificacionPersonal(
    id: string,
    punto: PuntoVerificacion,
    decision: { estado: 'aprobado' | 'rechazado'; nota?: string; archivoId?: string | null; referenciasConfirmadas?: number },
    _actor: Actor,
  ) {
    return this.cambiar<Postulacion>('PUT', `/v1/postulaciones/${q(id)}/verificacion/${q(punto)}`, decision)
  }
  agregarNotaPostulacion(id: string, texto: string, _actor: Actor) {
    return this.cambiar<Postulacion>('POST', `/v1/postulaciones/${q(id)}/notas`, { texto })
  }

  // ---------- chat del servicio ----------

  listarMensajes(solicitudId: string, _actor: Actor) {
    return this.pedir<Conversacion>('GET', `/v1/solicitudes/${q(solicitudId)}/mensajes`)
  }
  enviarMensaje(solicitudId: string, texto: string, _actor: Actor) {
    return this.cambiar<MensajeEnviado>('POST', `/v1/solicitudes/${q(solicitudId)}/mensajes`, {
      texto,
    })
  }
  async marcarLeidos(solicitudId: string, _actor: Actor): Promise<void> {
    const r = await this.pedir<{ cambiaron: number }>(
      'POST',
      `/v1/solicitudes/${q(solicitudId)}/mensajes/leidos`,
      {},
    )
    // Solo si cambió algo: así el aviso de «sin leer» se actualiza sin volver a leer todo.
    if (r.ok && r.valor.cambiaron > 0) this.avisar()
  }
  noLeidos(_actor: Actor) {
    return this.leer<NoLeidosChat>('/v1/mensajes/no-leidos', SIN_NO_LEIDOS)
  }

  // ---------- "Voy en camino" ----------

  actualizarPosicion(solicitudId: string, posicion: PosicionEnCaminoInput, _actor: Actor) {
    return this.pedir<PosicionEnCamino>(
      'POST',
      `/v1/solicitudes/${q(solicitudId)}/posicion`,
      posicion,
    )
  }
  posicionEnCamino(solicitudId: string, _lector: Lector) {
    return this.leer<EnCaminoVisible | null>(`/v1/solicitudes/${q(solicitudId)}/en-camino`, null)
  }

  // ---------- archivos ----------

  async subirArchivo(input: SubirArchivoInput): Promise<ResultadoRepo<ArchivoSubido>> {
    const p = new URLSearchParams({ proposito: input.proposito, nombre: input.nombre.slice(-120) })
    if (input.solicitudId) p.set('solicitudId', input.solicitudId)
    return this.pedir<ArchivoSubido>('POST', `/v1/archivos?${p}`, undefined, {
      datos: input.archivo,
      tipo: input.archivo.type || 'application/octet-stream',
    })
  }

  async enlaceArchivo(archivoId: string): Promise<string | null> {
    const r = await this.leer<{ url: string } | null>(
      `/v1/archivos/${q(archivoId)}/enlace`,
      null,
    )
    return r?.url ?? null
  }

  // ---------- avisos ----------

  listarBandejaAvisos() {
    return this.leer<AvisoEnBandeja[]>('/v1/avisos', [])
  }

  // ---------- «Fixer elige» y «Con ofertas» ----------

  listarTrabajosCerca(_actor: Actor): Promise<TrabajoVisible[]> {
    return this.leer<TrabajoVisible[]>('/v1/trabajos-cerca', [])
  }
  listarOfrecimientos(_actor: Actor): Promise<TrabajoVisible[]> {
    return this.leer<TrabajoVisible[]>('/v1/ofrecimientos', [])
  }
  ofertar(solicitudId: string, input: NuevaOfertaInput, _actor: Actor) {
    return this.cambiar<TrabajoVisible>('POST', `/v1/solicitudes/${q(solicitudId)}/ofertas`, input)
  }
  retirarOferta(solicitudId: string, ofertaId: string, _actor: Actor) {
    return this.cambiar<TrabajoVisible>(
      'POST',
      `/v1/solicitudes/${q(solicitudId)}/ofertas/${q(ofertaId)}/retirar`,
      {},
    )
  }
  responderOfrecimiento(solicitudId: string, input: RespuestaOfrecimientoInput, _actor: Actor) {
    return this.cambiar<{ asignada: boolean }>(
      'POST',
      `/v1/solicitudes/${q(solicitudId)}/ofrecimiento`,
      input,
    )
  }
  listarOfertas(solicitudId: string, _actor: Actor) {
    return this.pedir<OfertaVisible[]>('GET', `/v1/solicitudes/${q(solicitudId)}/ofertas`)
  }
  candidatasParaOfrecer(solicitudId: string, _actor: Actor) {
    return this.pedir<CandidataVisible[]>('GET', `/v1/solicitudes/${q(solicitudId)}/candidatas`)
  }
  perfilesPersonal(ids: string[]): Promise<PerfilPersonal[]> {
    if (!ids.length) return Promise.resolve([])
    return this.leer<PerfilPersonal[]>(`/v1/personal/perfiles?ids=${q(ids.join(','))}`, [])
  }

  // ---------- pedir en 1 toque ----------

  listarPreferenciasHogar(clienteId: string): Promise<PreferenciaHogar[]> {
    return this.leer<PreferenciaHogar[]>(`/v1/clientes/${q(clienteId)}/preferencias-hogar`, [])
  }
  guardarPreferenciaHogar(hogarId: string, input: PreferenciaHogarInput, _actor: Actor) {
    return this.cambiar<PreferenciaHogar>('PUT', `/v1/hogares/${q(hogarId)}/preferencia`, input)
  }
  listarFavoritas(clienteId: string): Promise<Favorita[]> {
    return this.leer<Favorita[]>(`/v1/clientes/${q(clienteId)}/favoritas`, [])
  }
  marcarFavorita(proveedorId: string, _actor: Actor) {
    return this.cambiar<Favorita[]>('POST', `/v1/favoritas/${q(proveedorId)}`, {})
  }
  quitarFavorita(proveedorId: string, _actor: Actor) {
    return this.cambiar<Favorita[]>('POST', `/v1/favoritas/${q(proveedorId)}/quitar`, {})
  }
  crearRecurrencia(input: NuevaRecurrenciaInput, _actor: Actor) {
    return this.cambiar<Recurrencia>('POST', '/v1/recurrencias', input)
  }
  listarRecurrencias(clienteId: string): Promise<Recurrencia[]> {
    return this.leer<Recurrencia[]>(`/v1/clientes/${q(clienteId)}/recurrencias`, [])
  }
  cambiarRecurrencia(id: string, cambio: CambioRecurrencia, _actor: Actor) {
    return this.cambiar<Recurrencia>('POST', `/v1/recurrencias/${q(id)}/cambio`, { cambio })
  }

  // ---------- autoservicio: avisos y calificación del personal ----------
  // Cancelar, cambiar la fecha, calificar y propina ya van por `ejecutar`.

  listarAvisos(_actor: Actor): Promise<AvisoCliente[]> {
    return this.leer<AvisoCliente[]>('/v1/mis-avisos', [])
  }
  async marcarAvisosLeidos(ids: readonly string[] | 'todos', _actor: Actor): Promise<void> {
    await this.cambiar<null>('POST', '/v1/mis-avisos/leidos', { ids })
  }
  calificacionProveedor(proveedorId: string): Promise<CalificacionProveedor> {
    return this.leer<CalificacionProveedor>(
      `/v1/proveedores/${q(proveedorId)}/calificacion`,
      { proveedorId, promedio: null, calificaciones: 0, servicios: 0, etiquetas: [] },
    )
  }

  // ---------- día a día del personal ----------

  obtenerDisponibilidad(proveedorId: string, _actor: Actor) {
    return this.pedir<Disponibilidad>('GET', `/v1/proveedores/${q(proveedorId)}/disponibilidad`)
  }
  guardarDisponibilidad(input: DisponibilidadInput, actor: Actor) {
    return this.cambiar<Disponibilidad>(
      'PUT',
      `/v1/proveedores/${q(actor.id)}/disponibilidad`,
      input,
    )
  }
  gananciasPersonal(proveedorId: string, _actor: Actor) {
    return this.pedir<Ganancias>('GET', `/v1/proveedores/${q(proveedorId)}/ganancias`)
  }
  calificacionesPersonal(proveedorId: string, _actor: Actor) {
    return this.pedir<CalificacionesPersonal>(
      'GET',
      `/v1/proveedores/${q(proveedorId)}/calificaciones`,
    )
  }
  agendaPersonal(proveedorId: string, _actor: Actor) {
    return this.pedir<AgendaPersonal>('GET', `/v1/proveedores/${q(proveedorId)}/agenda`)
  }
  calendarioPersonal(proveedorId: string, _actor: Actor) {
    return this.pedir<{ url: string | null; eventos: DatosEventoCalendario[] }>(
      'GET',
      `/v1/proveedores/${q(proveedorId)}/calendario`,
    )
  }
  estadoPostulacionPropia(_token?: string) {
    return this.pedir<EstadoPostulacionPropio>('GET', '/v1/postulaciones/mias')
  }

  // ---------- operación del equipo ----------

  sugerenciasAsignacion(solicitudId: string, _actor: Actor) {
    return this.pedir<SugerenciaVisible[]>('GET', `/v1/solicitudes/${q(solicitudId)}/sugerencias`)
  }
  calendarioDespacho(rango: RangoFechas, _actor: Actor) {
    const p = new URLSearchParams({ desde: rango.desde, hasta: rango.hasta })
    return this.pedir<CalendarioDespacho>('GET', `/v1/despacho/calendario?${p}`)
  }
  fichaCliente(clienteId: string, _actor: Actor) {
    return this.pedir<FichaCliente>('GET', `/v1/clientes/${q(clienteId)}/ficha`)
  }
  reporteOperacion(filtro: FiltroReporte, _actor: Actor) {
    const p = new URLSearchParams({
      desde: filtro.desde,
      hasta: filtro.hasta,
      agrupacion: filtro.agrupacion,
    })
    return this.pedir<ReporteOperacion>('GET', `/v1/reportes/operacion?${p}`)
  }
  reenviarAviso(solicitudId: string, _actor: Actor) {
    return this.cambiar<AvisoEnBandeja>(
      'POST',
      `/v1/solicitudes/${q(solicitudId)}/reenviar-aviso`,
      {},
    )
  }

  // ---------- módulos de la BC ----------

  async tarifarioVigente() {
    return this.leerObligatorio<Tarifario>('/v1/tarifario')
  }
  listarTarifarios(_actor: Actor) {
    return this.pedir<Tarifario[]>('GET', '/v1/tarifarios')
  }
  crearTarifario(input: unknown, _actor: Actor) {
    return this.cambiar<Tarifario>('POST', '/v1/tarifarios', input)
  }
  anotarListaEspera(input: unknown, _actor: Actor | null) {
    return this.cambiar<EntradaListaEspera>('POST', '/v1/lista-espera', input)
  }
  listarListaEspera(_actor: Actor) {
    return this.pedir<EntradaListaEspera[]>('GET', '/v1/lista-espera')
  }
  marcarListaEsperaAvisada(ids: string[], _actor: Actor) {
    return this.cambiar<EntradaListaEspera[]>('POST', '/v1/lista-espera/avisadas', { ids })
  }
  listarCreditos(clienteId: string, _actor: Actor) {
    return this.pedir<{ creditos: Credito[]; saldoCentavos: number }>('GET', `/v1/clientes/${q(clienteId)}/creditos`)
  }
  otorgarCredito(input: unknown, _actor: Actor) {
    return this.cambiar<Credito>('POST', '/v1/creditos', input)
  }
  registrarQueja(input: unknown, _actor: Actor) {
    return this.cambiar<Queja>('POST', '/v1/quejas', input)
  }
  listarQuejas(_actor: Actor) {
    return this.pedir<Queja[]>('GET', '/v1/quejas')
  }
  acusarQueja(id: string, _actor: Actor) {
    return this.cambiar<Queja>('POST', `/v1/quejas/${q(id)}/acuse`, {})
  }
  resolverQueja(id: string, resolucion: string, _actor: Actor) {
    return this.cambiar<Queja>('POST', `/v1/quejas/${q(id)}/resolucion`, { resolucion })
  }
  obtenerDatosFactura(clienteId: string, _actor: Actor) {
    return this.pedir<DatosFactura | null>('GET', `/v1/clientes/${q(clienteId)}/datos-factura`)
  }
  guardarDatosFactura(clienteId: string, input: unknown, _actor: Actor) {
    return this.cambiar<DatosFactura>('PUT', `/v1/clientes/${q(clienteId)}/datos-factura`, input)
  }
  listarFacturas(_actor: Actor) {
    return this.pedir<Factura[]>('GET', '/v1/facturas')
  }
  facturaDeSolicitud(solicitudId: string, _actor: Actor) {
    return this.pedir<Factura | null>('GET', `/v1/solicitudes/${q(solicitudId)}/factura`)
  }
  emitirFactura(id: string, input: unknown, _actor: Actor) {
    return this.cambiar<Factura>('POST', `/v1/facturas/${q(id)}/emision`, input)
  }
  anularFactura(id: string, _actor: Actor) {
    return this.cambiar<Factura>('POST', `/v1/facturas/${q(id)}/anulacion`, {})
  }
  obtenerPagoPersonal(_actor: Actor) {
    return this.pedir<PagoPersonal>('GET', '/v1/ajustes/pago-personal')
  }
  guardarPagoPersonal(input: unknown, _actor: Actor) {
    return this.cambiar<PagoPersonal>('PUT', '/v1/ajustes/pago-personal', input)
  }
  generarLiquidaciones(_actor: Actor) {
    return this.cambiar<Liquidacion[]>('POST', '/v1/liquidaciones/generar', {})
  }
  listarLiquidaciones(_actor: Actor) {
    return this.pedir<Liquidacion[]>('GET', '/v1/liquidaciones')
  }
  misLiquidaciones(personaId: string, _actor: Actor) {
    return this.pedir<Liquidacion[]>('GET', `/v1/personal/${q(personaId)}/liquidaciones`)
  }
  aprobarLiquidacion(id: string, _actor: Actor) {
    return this.cambiar<Liquidacion>('POST', `/v1/liquidaciones/${q(id)}/aprobacion`, {})
  }
  pagarLiquidacion(id: string, referencia: string, _actor: Actor) {
    return this.cambiar<Liquidacion>('POST', `/v1/liquidaciones/${q(id)}/pago`, { referencia })
  }

  private async leerObligatorio<T>(ruta: string): Promise<T> {
    const r = await this.pedir<T>('GET', ruta)
    if (r.ok) return r.valor
    throw new ErrorHttp(r.error)
  }
}
