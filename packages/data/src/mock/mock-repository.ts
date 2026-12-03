import {
  FIXO_CONFIG,
  accionSchema,
  aplicar,
  crearSolicitud,
  diferencias,
  esTelefonoGT,
  hoyEnGuatemala,
  normalizarTelefono,
  hogarSchema,
  nuevoHogarSchema,
  nuevaPostulacionSchema,
  nuevaSolicitudConCatalogo,
  normalizarPedido,
  puedeGuardarHogar,
  moverPostulacion as moverPostulacionDominio,
  pendientesDeVencer,
  proveedorDesdePostulacion,
  referenciaPostulacion,
  aleatorioReferencia,
  requiereBitacoraDireccion,
  vistaHogar,
  sinSecretos,
  type AccionInput,
  type CodigosLlegada,
  type VerificacionHogar,
  type VerificarHogarInput,
  type Actor,
  type Cliente,
  type ClientePorEquipoInput,
  type CodigoAcceso,
  type CompletarCuentaInput,
  type CrearCuentaInput,
  type Hogar,
  type Lector,
  type EtapaPostulacion,
  type NuevoHogarInput,
  type NuevaPostulacionInput,
  type PermisoAlta,
  type Postulacion,
  type EventoBitacora,
  type EventoNuevo,
  type FixoConfig,
  type EnCaminoVisible,
  type PosicionEnCamino,
  type PosicionEnCaminoInput,
  type NuevaSolicitudInput,
  type NuevaSolicitudPorEquipoInput,
  type Proveedor,
  type ServicioCatalogo,
  type SesionAcceso,
  type SolicitarCodigoInput,
  type Solicitud,
  type UsuarioInterno,
  type VerificarCodigoInput,
  type Mensaje,
  type NoLeidosChat,
  type RegistroChat,
  type CambioRecurrencia,
  type Favorita,
  type NuevaRecurrenciaInput,
  type OfertaVisible,
  type PerfilPersonal,
  type PreferenciaHogar,
  type PreferenciaHogarInput,
  type Recurrencia,
  type ReputacionBase,
  type TrabajoVisible,
  type AvisoCliente,
  type CalificacionProveedor,
} from '@fixer/domain'
import type { ZodError } from 'zod'
import type {
  AccesoVerificado,
  CodigoEnviado,
  FiltroPostulaciones,
  FiltroSolicitudes,
  FixerRepository,
  ResultadoRepo,
  Conversacion,
  MensajeEnviado,
  CandidataVisible,
  NuevaOfertaInput,
  RespuestaOfrecimientoInput,
} from '../repositorio'
import * as modos from './modos'
import * as rapido from './pedido-rapido'
import * as acceso from './acceso'
import { avisosEn, calificacionEn, marcarAvisosLeidosEn } from './autoservicio'
import {
  actualizarPosicionEn,
  posicionEnCaminoEn,
  sinPinParaBitacora,
  sinPosicionesTerminadas,
} from './en-camino'
import type { Almacen } from './almacen'
import * as chat from './chat'
import {
  codigosDeLlegadaEn,
  conVerificacionAlGuardar,
  hogarDeSolicitudVerificado,
  verificacionHogarEn,
  verificarHogarEn,
} from './llegada'
import { completarCuentaClienteEn, crearClientePorEquipoEn, crearSolicitudPorEquipoEn, type PasoPorEquipo } from './por-equipo'

export interface EstadoDemo {
  version: 1
  /** Día (hora de Guatemala) en que se armó la semilla; si pasa un día, la demo se renueva para que "hoy" nunca quede vacío. */
  semillaFecha?: string
  contador: number
  solicitudes: Solicitud[]
  proveedores: Proveedor[]
  usuarios: UsuarioInterno[]
  servicios: ServicioCatalogo[]
  /** Solo se agregan eventos; nunca se editan ni se borran. */
  bitacora: EventoBitacora[]
  /** idempotencyKey → id de la solicitud creada. */
  idempotencia: Record<string, string>
  /** Postulaciones de personas que quieren trabajar con Fixer (frente "postulaciones"). */
  postulaciones?: Postulacion[]
  clientes?: Cliente[]
  hogares?: Hogar[]
  /** Códigos de acceso de la última hora (cliente, proveedor y equipo). */
  codigosAcceso?: CodigoAcceso[]
  /** Sesiones abiertas. Fase 3: en el servidor, ligadas a una cookie httpOnly. */
  sesiones?: SesionAcceso[]
  /** Permisos de alta de clientes que verificaron su teléfono y aún no tienen cuenta. */
  permisosAlta?: PermisoAlta[]
  /** Mensajes del chat de cada servicio. No van a la bitácora. */
  mensajes?: Mensaje[]
  /** Último estado del chat que quedó en la bitácora, por solicitud. */
  chats?: Record<string, RegistroChat>
  /** "Voy en camino": última ubicación por solicitud. Sin historial; se borra al llegar. */
  posicionesEnCamino?: Record<string, PosicionEnCamino>
  /** Calificaciones previas del personal (semilla). Si falta, `REPUTACION_SEMILLA`. */
  reputaciones?: Record<string, ReputacionBase>
  /** «Limpieza de siempre» de cada casa. */
  preferenciasHogar?: PreferenciaHogar[]
  /** Favoritas por cliente. */
  favoritas?: Record<string, Favorita[]>
  /** Limpiezas fijas (cada semana o cada 15 días). */
  recurrencias?: Recurrencia[]
  /** Avisos leídos por cuenta (`cliente:<id>` o `proveedor:<id>`). Los avisos salen de la bitácora. */
  avisosLeidos?: Record<string, string[]>
}

export interface OpcionesMock {
  almacen: Almacen
  semilla: () => EstadoDemo
  config?: FixoConfig
  /** ISO UTC; por defecto reloj real. */
  reloj?: () => string
  generarId?: () => string
  /** Código de acceso de 6 dígitos; en pruebas se fija para no depender del azar. */
  generarCodigoAcceso?: () => string
}

const CLIENTE_WEB: Actor = { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' }

export function tokenSeguro(bytes = 18): string {
  const b = new Uint8Array(bytes)
  crypto.getRandomValues(b)
  return btoa(String.fromCharCode(...b))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function camposDeError(e: ZodError): Record<string, string> {
  const campos: Record<string, string> = {}
  for (const i of e.issues) {
    const k = i.path.join('.') || '_'
    campos[k] ??= i.message
  }
  return campos
}

/** Implementación de demo: todo en el navegador, con las mismas reglas del dominio. */
export class MockRepository implements FixerRepository {
  private escuchas = new Set<() => void>()
  private readonly config: FixoConfig
  private readonly reloj: () => string
  private readonly generarId: () => string
  private readonly depsAcceso: acceso.DependenciasAcceso

  constructor(private readonly op: OpcionesMock) {
    this.config = op.config ?? FIXO_CONFIG
    this.reloj = op.reloj ?? (() => new Date().toISOString())
    this.generarId = op.generarId ?? (() => crypto.randomUUID())
    this.depsAcceso = {
      ahora: () => this.ahora(),
      generarId: () => this.generarId(),
      generarCodigo: op.generarCodigoAcceso ?? (() => acceso.codigoAleatorio()),
      generarToken: () => tokenSeguro(24),
      evento: (ev) => this.evento(ev),
    }
    op.almacen.escuchar?.(() => this.avisar())
  }

  // ---------- estado ----------

  private leer(): EstadoDemo {
    return this.leerCrudo()
  }

  /** Una sola escritura con el estado completo: la acción se guarda entera o no se guarda. */
  private guardar(e: EstadoDemo) {
    this.op.almacen.escribir(JSON.stringify(e))
    this.avisar()
  }

  private avisar() {
    for (const cb of this.escuchas) cb()
  }

  private evento(e: EventoNuevo): EventoBitacora {
    return { id: this.generarId(), ...e }
  }

  private ahora() {
    return this.reloj()
  }

  private aplicarVencimientosPerezosos(e: EstadoDemo): EstadoDemo {
    const ahora = this.ahora()
    const ids = pendientesDeVencer(e.solicitudes, ahora).map((s) => s.id)
    if (!ids.length) return e
    const sistema: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' }
    let solicitudes = e.solicitudes
    let bitacora = e.bitacora
    for (const id of ids) {
      const s = solicitudes.find((x) => x.id === id)
      if (!s) continue
      const r = aplicar(
        s,
        { tipo: 'vencer_ventana' },
        {
          actor: sistema,
          ahora,
          config: this.config,
          solicitudes,
          proveedores: e.proveedores,
          servicios: e.servicios,
        },
      )
      if (r.ok) {
        solicitudes = solicitudes.map((x) => (x.id === id ? r.valor.solicitud : x))
        bitacora = [...bitacora, this.evento(r.valor.evento)]
      }
    }
  const nuevo = { ...e, solicitudes, bitacora }
    this.op.almacen.escribir(JSON.stringify(nuevo))
    return nuevo
  }

  private estadoLectura(): EstadoDemo {
    return this.modosAlDia(this.chatsAlDia(this.aplicarVencimientosPerezosos(this.leerCrudo())))
  }

  /**
   * «Fixer elige», «Con ofertas» y limpiezas fijas al leer: vencimientos, asignar a la persona
   * elegida y crear las visitas que ya tocan. Sin avisar, como los demás vencimientos.
   */
  private modosAlDia(e: EstadoDemo): EstadoDemo {
    const ahora = this.ahora()
    let actual = e
    const eventos: EventoNuevo[] = []
    const visitas = rapido.recurrenciasAlDia(actual, ahora, this.config, {
      id: () => this.generarId(),
      token: () => tokenSeguro(),
    })
    if (visitas?.estado) {
      actual = visitas.estado
      eventos.push(...visitas.eventos)
    }
    const r = modos.modosAlDia(actual, ahora, this.config)
    if (r?.estado) {
      actual = r.estado
      eventos.push(...r.eventos)
    }
    if (actual === e) return e
    const nuevo = { ...actual, bitacora: [...actual.bitacora, ...eventos.map((ev) => this.evento(ev))] }
    this.op.almacen.escribir(JSON.stringify(nuevo))
    return nuevo
  }

  /** Guarda un paso de `modos.ts` o `pedido-rapido.ts`: estado y eventos en una sola escritura. */
  private paso<T>(paso: { estado: EstadoDemo | null; eventos: EventoNuevo[]; resultado: ResultadoRepo<T> }): ResultadoRepo<T> {
    if (paso.estado) {
      this.guardar({ ...paso.estado, bitacora: [...paso.estado.bitacora, ...paso.eventos.map((ev) => this.evento(ev))] })
    }
    return paso.resultado
  }

  /** Registra «se abrió / se cerró el chat» y borra mensajes vencidos (sin avisar, como los vencimientos). */
  private chatsAlDia(e: EstadoDemo): EstadoDemo {
    const r = chat.chatsAlDia(e, this.ahora(), this.config)
    if (!r) return e
    const nuevo = { ...r.estado, bitacora: [...r.estado.bitacora, ...r.eventos.map((ev) => this.evento(ev))] }
    this.op.almacen.escribir(JSON.stringify(nuevo))
    return nuevo
  }

  private leerCrudo(): EstadoDemo {
    const crudo = this.op.almacen.leer()
    if (crudo) {
      try {
        const e = JSON.parse(crudo) as EstadoDemo
        if (e.version === 1) return acceso.completarTelefonosEquipo(e, this.op.semilla)
      } catch {
        /* estado dañado */
      }
    }
    const s = this.op.semilla()
    this.op.almacen.escribir(JSON.stringify(s))
    return s
  }

  reiniciar() {
    this.op.almacen.borrar()
    this.guardar(this.op.semilla())
  }

  suscribir(cb: () => void) {
    this.escuchas.add(cb)
    return () => {
      this.escuchas.delete(cb)
    }
  }

  // ---------- solicitudes ----------

  async crearSolicitud(input: NuevaSolicitudInput, actor: Actor): Promise<ResultadoRepo<Solicitud>> {
    const e = this.leer()
    const p = nuevaSolicitudConCatalogo(input, e.servicios)
    if (!p.ok) {
      return {
        ok: false,
        error: { codigo: 'DATOS_INVALIDOS', mensaje: p.mensaje, campos: {} },
      }
    }
    if (actor.tipo !== 'cliente') {
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo el cliente puede crear solicitudes.' } }
    }
    const hogar = (e.hogares ?? []).find((h) => h.id === p.data.hogarId && h.clienteId === actor.id)
    if (!hogar) {
      return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos esa casa.' } }
    }
    const previa = e.idempotencia[p.data.idempotencyKey]
    if (previa) {
      const s = e.solicitudes.find((x) => x.id === previa)
      if (s) return { ok: true, valor: sinSecretos(s) }
    }
    // Modo, favorita y precio sugerido, según lo que Edgar habilitó.
    const pedido = normalizarPedido(p.data, this.config)
    if (!pedido.ok) {
      return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje: pedido.mensaje, campos: {} } }
    }
    const favorita = e.proveedores.find((x) => x.id === pedido.valor.personaPreferidaId && x.activo)
    const datos = { ...p.data, ...pedido.valor, personaPreferidaId: favorita?.id ?? null }
    const hogarSnapshot = {
      tipo: hogar.tipo,
      habitaciones: hogar.habitaciones,
      banos: hogar.banos,
      niveles: hogar.niveles,
      mascotas: hogar.mascotas,
      municipioId: hogar.ubicacion.municipioId,
      zona: hogar.ubicacion.zona,
    }
    const contador = e.contador + 1
    const { solicitud, evento } = crearSolicitud(
      datos,
      { id: this.generarId(), codigo: `FX-${String(contador).padStart(4, '0')}`, token: tokenSeguro() },
      { actor, ahora: this.ahora(), clienteId: actor.id, hogarSnapshot, config: this.config },
    )
    this.guardar({
      ...e,
      contador,
      solicitudes: [...e.solicitudes, solicitud],
      bitacora: [...e.bitacora, this.evento(evento)],
      idempotencia: { ...e.idempotencia, [p.data.idempotencyKey]: solicitud.id },
    })
    return { ok: true, valor: sinSecretos(solicitud) }
  }

  async obtenerSolicitud(id: string) {
    const e = this.estadoLectura()
    const s = e.solicitudes.find((x) => x.id === id)
    return s ? sinSecretos(s) : null
  }

  async obtenerPorToken(token: string) {
    const e = this.estadoLectura()
    const s = e.solicitudes.find((x) => x.token === token)
    return s ? sinSecretos(s) : null
  }

  async listarSolicitudes(filtro: FiltroSolicitudes = {}) {
    const texto = filtro.texto?.trim().toLowerCase()
    const crudo = this.leer()
    const clientes = crudo.clientes ?? []
    const hogares = crudo.hogares ?? []
    const e = this.estadoLectura()
    return e.solicitudes
      .filter((s) => !filtro.estados?.length || filtro.estados.includes(s.estado))
      .filter((s) => {
        if (!texto) return true
        const cli = clientes.find((c) => c.id === s.clienteId)
        const hogar = hogares.find((h) => h.id === s.hogarId)
        const dir = hogar?.privado.direccion ?? ''
        return [s.codigo, cli?.nombre, cli?.telefono, dir, s.hogarSnapshot.municipioId]
          .join(' ')
          .toLowerCase()
          .includes(texto)
      })
      .sort((a, b) => a.creadaEn.localeCompare(b.creadaEn))
      .map(sinSecretos)
  }

  async ejecutar(id: string, accionInput: AccionInput, actor: Actor): Promise<ResultadoRepo<Solicitud>> {
    const p = accionSchema.safeParse(accionInput)
    if (!p.success)
      return {
        ok: false,
        error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa los datos', campos: camposDeError(p.error) },
      }
    const e = this.leer()
    const s = e.solicitudes.find((x) => x.id === id)
    if (!s) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la solicitud.' } }
    const hogar = (e.hogares ?? []).find((h) => h.id === s.hogarId)
    const r = aplicar(s, p.data, {
      actor,
      ahora: this.ahora(),
      config: this.config,
      solicitudes: e.solicitudes,
      proveedores: e.proveedores,
      servicios: e.servicios,
      hogarCoordenadas: hogar?.privado.coordenadas ?? null,
      hogarVerificado: hogarDeSolicitudVerificado(e, s.hogarId),
      reputaciones: modos.reputacionesDe(e),
    })
    if (!r.ok) {
      // Algunos rechazos se guardan igual (p. ej. un código incorrecto suma un intento).
      const { persistir, ...error } = r.error
      if (persistir) {
        this.guardar({
          ...e,
          solicitudes: e.solicitudes.map((x) => (x.id === id ? persistir.solicitud : x)),
          bitacora: [...e.bitacora, this.evento(persistir.evento)],
        })
      }
      return { ok: false, error }
    }
    this.guardar(
      sinPosicionesTerminadas({
        ...e,
        solicitudes: e.solicitudes.map((x) => (x.id === id ? r.valor.solicitud : x)),
        bitacora: [...e.bitacora, this.evento(r.valor.evento)],
      }),
    )
    return { ok: true, valor: sinSecretos(r.valor.solicitud) }
  }

  // ---------- llegada y verificación de la casa ----------

  async codigosDeLlegada(solicitudId: string, actor: Actor): Promise<CodigosLlegada | null> {
    return codigosDeLlegadaEn(this.estadoLectura(), solicitudId, actor, this.ahora())
  }

  async verificarHogar(
    hogarId: string,
    input: VerificarHogarInput,
    actor: Actor,
  ): Promise<ResultadoRepo<VerificacionHogar>> {
    const e = this.leer()
    const r = verificarHogarEn(e, hogarId, input, actor, this.ahora())
    if (r.estado && r.evento) {
      this.guardar({ ...r.estado, bitacora: [...e.bitacora, this.evento(r.evento)] })
    }
    return r.resultado
  }

  async verificacionHogar(hogarId: string): Promise<VerificacionHogar | null> {
    return verificacionHogarEn(this.leer(), hogarId)
  }

  // ---------- chat del servicio (lógica en ./chat.ts) ----------

  async listarMensajes(solicitudId: string, actor: Actor): Promise<ResultadoRepo<Conversacion>> {
    return chat.conversacionEn(this.estadoLectura(), solicitudId, actor, this.ahora(), this.config)
  }

  async enviarMensaje(solicitudId: string, texto: string, actor: Actor): Promise<ResultadoRepo<MensajeEnviado>> {
    const deps = { ahora: this.ahora(), config: this.config, id: this.generarId() }
    const r = chat.enviarMensajeEn(this.estadoLectura(), solicitudId, texto, actor, deps)
    if (r.estado) this.guardar(r.estado)
    return r.resultado
  }

  // ---------- "Voy en camino" ----------

  async actualizarPosicion(
    solicitudId: string,
    posicion: PosicionEnCaminoInput,
    actor: Actor,
  ): Promise<ResultadoRepo<PosicionEnCamino>> {
    const r = actualizarPosicionEn(this.leer(), solicitudId, posicion, actor, this.ahora())
    if (r.estado) this.guardar(r.estado)
    return r.resultado
  }

  async marcarLeidos(solicitudId: string, actor: Actor): Promise<void> {
    const e = chat.marcarLeidosEn(this.estadoLectura(), solicitudId, actor, this.ahora(), this.config)
    if (e) this.guardar(e)
  }

  async noLeidos(actor: Actor): Promise<NoLeidosChat> {
    return chat.noLeidosEn(this.estadoLectura(), actor)
  }

  async posicionEnCamino(solicitudId: string, lector: Lector): Promise<EnCaminoVisible | null> {
    return posicionEnCaminoEn(this.estadoLectura(), solicitudId, lector, this.ahora(), this.config)
  }

  // ---------- autoservicio: avisos y calificación del personal (lógica en ./autoservicio.ts) ----------

  async listarAvisos(actor: Actor): Promise<AvisoCliente[]> {
    return avisosEn(this.estadoLectura(), actor, this.ahora())
  }

  async marcarAvisosLeidos(ids: readonly string[] | 'todos', actor: Actor): Promise<void> {
    const e = marcarAvisosLeidosEn(this.estadoLectura(), ids, actor, this.ahora())
    if (e) this.guardar(e)
  }

  async calificacionProveedor(proveedorId: string): Promise<CalificacionProveedor> {
    return calificacionEn(this.estadoLectura(), proveedorId)
  }

  // ---------- catálogos ----------

  private guardarEntidad<T extends { id: string }>(
    clave: 'proveedores' | 'usuarios' | 'servicios',
    entidad: 'proveedor' | 'usuario' | 'servicio',
    valor: T,
    actor: Actor,
  ): ResultadoRepo<T> {
    if (actor.tipo !== 'admin')
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo un admin puede cambiar esto.' } }
    const e = this.leer()
    const lista = e[clave] as unknown as T[]
    const previo = lista.find((x) => x.id === valor.id) ?? null
    const { antes, despues } = previo
      ? diferencias(previo, valor)
      : { antes: null, despues: { ...valor } as Record<string, unknown> }
    if (previo && !despues) return { ok: true, valor }
    const nueva = previo ? lista.map((x) => (x.id === valor.id ? valor : x)) : [...lista, valor]
    this.guardar({
      ...e,
      [clave]: nueva,
      bitacora: [
        ...e.bitacora,
        this.evento({
          en: this.ahora(),
          actor,
          accion: previo ? 'editar' : 'crear',
          entidad,
          entidadId: valor.id,
          antes,
          despues,
        }),
      ],
    })
    return { ok: true, valor }
  }

  async listarProveedores() {
    return this.leer().proveedores
  }
  async guardarProveedor(p: Proveedor, actor: Actor) {
    return this.guardarEntidad('proveedores', 'proveedor', p, actor)
  }
  async listarUsuarios() {
    return this.leer().usuarios
  }
  async guardarUsuario(u: UsuarioInterno, actor: Actor): Promise<ResultadoRepo<UsuarioInterno>> {
    // El equipo entra con su teléfono y un código: tiene que ser válido y de una sola persona.
    const telefono = normalizarTelefono(u.telefono ?? '')
    if (!esTelefonoGT(telefono)) {
      const mensaje = 'Escribe un teléfono de Guatemala de 8 dígitos.'
      return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje, campos: { telefono: mensaje } } }
    }
    if (this.leer().usuarios.some((x) => x.id !== u.id && x.telefono === telefono)) {
      const mensaje = 'Ese teléfono ya es de otra persona del equipo.'
      return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje, campos: { telefono: mensaje } } }
    }
    return this.guardarEntidad('usuarios', 'usuario', { ...u, telefono }, actor)
  }
  async listarServicios() {
    return this.leer().servicios
  }
  async guardarServicio(s: ServicioCatalogo, actor: Actor) {
    return this.guardarEntidad('servicios', 'servicio', s, actor)
  }

  async bitacora(filtro: { entidadId?: string } = {}) {
    return this.estadoLectura()
      .bitacora.filter((ev) => !filtro.entidadId || ev.entidadId === filtro.entidadId)
      .slice()
      .reverse()
  }

  // ---------- postulaciones (frente "postulaciones") ----------

  async crearPostulacion(input: NuevaPostulacionInput): Promise<ResultadoRepo<Postulacion>> {
    const p = nuevaPostulacionSchema.safeParse(input)
    if (!p.success)
      return {
        ok: false,
        error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa los datos del formulario.', campos: camposDeError(p.error) },
      }

    const e = this.leer()
    const idPrevio = e.idempotencia[p.data.idempotencyKey]
    if (idPrevio) {
      const existente = (e.postulaciones ?? []).find((x) => x.id === idPrevio)
      if (existente) return { ok: true, valor: existente }
    }

    const ahora = this.ahora()
    const hoy = hoyEnGuatemala(new Date(this.reloj()))
    const idNuevo = this.generarId()

    const referencia = referenciaPostulacion(hoy, aleatorioReferencia())

    const nueva: Postulacion = {
      id: idNuevo,
      referencia,
      creadaEn: ahora,
      actualizadaEn: ahora,
      etapa: 'nueva',
      nombre: p.data.nombre,
      telefono: p.data.telefono,
      correo: p.data.correo ?? null,
      municipioId: p.data.municipioId,
      experiencia: p.data.experiencia,
      disponibilidad: p.data.disponibilidad,
      sobreTi: p.data.sobreTi,
      cv: p.data.cv ?? null,
      privacidadAceptadaEn: ahora,
      notas: [],
      historial: [
        { etapa: 'nueva', en: ahora, por: CLIENTE_WEB },
      ],
      motivoRechazo: null,
      proveedorId: null,
    }

    this.guardar({
      ...e,
      postulaciones: [...(e.postulaciones ?? []), nueva],
      idempotencia: { ...e.idempotencia, [p.data.idempotencyKey]: idNuevo },
      bitacora: [
        ...e.bitacora,
        this.evento({
          en: ahora,
          actor: CLIENTE_WEB,
          accion: 'crear',
          entidad: 'postulacion',
          entidadId: idNuevo,
          antes: null,
          despues: { referencia, etapa: 'nueva', nombre: nueva.nombre },
        }),
      ],
    })
    return { ok: true, valor: nueva }
  }

  async listarPostulaciones(filtro: FiltroPostulaciones = {}): Promise<Postulacion[]> {
    const texto = filtro.texto?.trim().toLowerCase()
    return (this.leer().postulaciones ?? [])
      .filter((p) => !filtro.etapas?.length || filtro.etapas.includes(p.etapa))
      .filter(
        (p) =>
          !texto ||
          [p.nombre, p.telefono, p.referencia, p.municipioId, p.sobreTi]
            .join(' ')
            .toLowerCase()
            .includes(texto),
      )
      .slice()
      .sort((a, b) => b.creadaEn.localeCompare(a.creadaEn))
  }

  async obtenerPostulacion(id: string): Promise<Postulacion | null> {
    return (this.leer().postulaciones ?? []).find((x) => x.id === id) ?? null
  }

  async moverPostulacion(
    id: string,
    etapa: EtapaPostulacion,
    actor: Actor,
    opciones?: { nota?: string; motivoRechazo?: string },
  ): Promise<ResultadoRepo<Postulacion>> {
    if (actor.tipo !== 'admin' && actor.tipo !== 'agente')
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo el equipo puede mover postulaciones.' } }

    const e = this.leer()
    const p = (e.postulaciones ?? []).find((x) => x.id === id)
    if (!p) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la postulación.' } }

    const r = moverPostulacionDominio(p, etapa, {
      actor,
      ahora: this.ahora(),
      motivoRechazo: opciones?.motivoRechazo,
      nota: opciones?.nota,
    })
    if (!r.ok) return { ok: false, error: { codigo: 'ESTADO_INVALIDO', mensaje: r.error } }

    const { postulacion: nueva, evento } = r.valor

    // Si se aprueba, crear el Proveedor y llenar proveedorId — todo en una escritura
    let proveedorCreado: Proveedor | null = null
    let postulacionFinal = nueva

    if (etapa === 'aprobada') {
      const proveedorId = this.generarId()
      proveedorCreado = proveedorDesdePostulacion(nueva, proveedorId, this.ahora())
      postulacionFinal = { ...nueva, proveedorId }
    }

    this.guardar({
      ...e,
      postulaciones: (e.postulaciones ?? []).map((x) =>
        x.id === id ? postulacionFinal : x,
      ),
      proveedores: proveedorCreado
        ? [...e.proveedores, proveedorCreado]
        : e.proveedores,
      bitacora: [
        ...e.bitacora,
        this.evento(evento),
        ...(proveedorCreado
          ? [
              this.evento({
                en: this.ahora(),
                actor,
                accion: 'crear',
                entidad: 'proveedor',
                entidadId: proveedorCreado.id,
                antes: null,
                despues: { nombre: proveedorCreado.nombre, municipios: proveedorCreado.municipios },
              }),
            ]
          : []),
      ],
    })

    return { ok: true, valor: postulacionFinal }
  }

  async agregarNotaPostulacion(id: string, texto: string, actor: Actor): Promise<ResultadoRepo<Postulacion>> {
    if (actor.tipo !== 'admin' && actor.tipo !== 'agente')
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo el equipo puede agregar notas.' } }

    const e = this.leer()
    const p = (e.postulaciones ?? []).find((x) => x.id === id)
    if (!p) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la postulación.' } }
    if (!texto.trim()) return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje: 'La nota no puede estar vacía.', campos: {} } }

    const ahora = this.ahora()
    const nueva: Postulacion = {
      ...p,
      actualizadaEn: ahora,
      notas: [...p.notas, { texto: texto.trim(), por: actor, en: ahora }],
    }

    this.guardar({
      ...e,
      postulaciones: (e.postulaciones ?? []).map((x) => (x.id === id ? nueva : x)),
      bitacora: [
        ...e.bitacora,
        this.evento({
          en: ahora,
          actor,
          accion: 'nota',
          entidad: 'postulacion',
          entidadId: id,
          antes: null,
          despues: { nota: texto.trim() },
        }),
      ],
    })

    return { ok: true, valor: nueva }
  }










  // ---------- clientes y "Mi hogar" (frente "hogar": reemplaza estos cuerpos) ----------

  async buscarClientes(texto?: string): Promise<Cliente[]> {
    const t = texto?.trim().toLowerCase()
    return (this.leer().clientes ?? []).filter(
      (c) => !t || [c.nombre, c.telefono, c.correo].join(' ').toLowerCase().includes(t),
    )
  }
  async obtenerCliente(id: string): Promise<Cliente | null> {
    return (this.leer().clientes ?? []).find((c) => c.id === id) ?? null
  }
  async listarHogares(clienteId: string): Promise<Hogar[]> {
    return (this.leer().hogares ?? []).filter((h) => h.clienteId === clienteId && !h.archivada)
  }
  async guardarHogar(h: Hogar, actor: Actor): Promise<ResultadoRepo<Hogar>> {
    const val = hogarSchema.safeParse(h)
    if (!val.success) {
      return {
        ok: false,
        error: {
          codigo: 'DATOS_INVALIDOS',
          mensaje: 'Revisa los datos de la casa',
          campos: camposDeError(val.error),
        },
      }
    }
    const e = this.leer()
    const lista = e.hogares ?? []
    const previo = lista.find((x) => x.id === val.data.id) ?? null
    const permiso = puedeGuardarHogar(actor, val.data, previo)
    if (!permiso.ok) return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: permiso.mensaje } }
    const cliente = (e.clientes ?? []).find((c) => c.id === val.data.clienteId)
    if (!cliente) {
      return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos al cliente.' } }
    }
    const ahora = this.ahora()
    const nueva: Hogar = conVerificacionAlGuardar(previo, {
      ...val.data,
      actualizadaEn: ahora,
      creadaEn: previo?.creadaEn ?? ahora,
    })
    const { antes, despues } = previo
      ? diferencias(previo, nueva)
      : { antes: null, despues: { ...nueva } as Record<string, unknown> }
    if (previo && !despues) return { ok: true, valor: previo }
    const actualizada = previo
      ? lista.map((x) => (x.id === nueva.id ? nueva : x))
      : [...lista, nueva]
    this.guardar({
      ...e,
      hogares: actualizada,
      bitacora: [
        ...e.bitacora,
        this.evento({
          en: ahora,
          actor,
          accion: previo ? 'editar' : 'crear',
          entidad: 'hogar',
          entidadId: nueva.id,
          antes: sinPinParaBitacora(antes),
          despues: sinPinParaBitacora(despues),
        }),
      ],
    })
    return { ok: true, valor: nueva }
  }

  async archivarHogar(id: string, actor: Actor): Promise<ResultadoRepo<Hogar>> {
    const e = this.leer()
    const hogar = (e.hogares ?? []).find((h) => h.id === id)
    if (!hogar) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la casa.' } }
    if (actor.tipo === 'cliente' && hogar.clienteId !== actor.id) {
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'No puedes archivar esta casa.' } }
    }
    const ahora = this.ahora()
    const nueva = { ...hogar, archivada: true, actualizadaEn: ahora }
    this.guardar({
      ...e,
      hogares: (e.hogares ?? []).map((h) => (h.id === id ? nueva : h)),
      bitacora: [
        ...e.bitacora,
        this.evento({
          en: ahora,
          actor,
          accion: 'archivar',
          entidad: 'hogar',
          entidadId: id,
          antes: { archivada: false },
          despues: { archivada: true },
        }),
      ],
    })
    return { ok: true, valor: nueva }
  }

  async obtenerHogarPara(
    hogarId: string,
    solicitudId: string | null,
    lector: Lector,
  ): Promise<import('@fixer/domain').HogarVisible | null> {
    const e = this.estadoLectura()
    const hogar = (e.hogares ?? []).find((h) => h.id === hogarId)
    if (!hogar) return null
    const solicitud = solicitudId ? e.solicitudes.find((s) => s.id === solicitudId) ?? null : null
    const visible = vistaHogar(hogar, solicitud, lector, this.ahora())
    if (requiereBitacoraDireccion(lector) && visible.privado != null) {
      this.guardar({
        ...e,
        bitacora: [
          ...e.bitacora,
          this.evento({
            en: this.ahora(),
            actor: { tipo: lector.tipo, id: lector.id, nombre: lector.id },
            accion: 'vio_direccion',
            entidad: 'hogar',
            entidadId: hogarId,
            antes: null,
            despues: { solicitudId },
          }),
        ],
      })
    }
    return visible
  }

  async listarSolicitudesDeCliente(clienteId: string): Promise<Solicitud[]> {
    const e = this.estadoLectura()
    return e.solicitudes
      .filter((s) => s.clienteId === clienteId)
      .sort((a, b) => b.creadaEn.localeCompare(a.creadaEn))
      .map(sinSecretos)
  }

  // ---------- acceso: teléfono + código (cliente, proveedor y equipo) ----------

  /** Aplica un paso de acceso: guarda el estado si cambió y devuelve el resultado. */
  private pasoAcceso<T>(paso: { estado: EstadoDemo | null; resultado: ResultadoRepo<T> }): ResultadoRepo<T> {
    if (paso.estado) this.guardar(paso.estado)
    return paso.resultado
  }

  async solicitarCodigo(input: SolicitarCodigoInput): Promise<ResultadoRepo<CodigoEnviado>> {
    return this.pasoAcceso(acceso.solicitarCodigo(this.leer(), input, this.depsAcceso))
  }

  async verificarCodigo(input: VerificarCodigoInput): Promise<ResultadoRepo<AccesoVerificado>> {
    return this.pasoAcceso(acceso.verificarCodigo(this.leer(), input, this.depsAcceso))
  }

  async crearCuentaCliente(
    input: CrearCuentaInput & { primerHogar: NuevoHogarInput },
  ): Promise<ResultadoRepo<{ cliente: Cliente; sesion: SesionAcceso }>> {
    return this.pasoAcceso(acceso.crearCuentaCliente(this.leer(), input, this.depsAcceso))
  }

  async cerrarSesion(token?: string): Promise<void> {
    const e = acceso.cerrarSesion(this.leer(), token)
    if (e) this.guardar(e)
  }

  /** Solo mock: sesión vigente con ese token (la fase 3 la resuelve el servidor con la cookie). */
  sesionActiva(token: string): SesionAcceso | null {
    return acceso.sesionPorToken(this.leer(), token, this.ahora())
  }

  async listarServiciosDeProveedor(proveedorId: string, rango: { desde: string; hasta: string }): Promise<Solicitud[]> {
    return this.estadoLectura()
      .solicitudes.filter(
        (s) =>
          s.proveedorId === proveedorId &&
          s.fecha >= rango.desde &&
          s.fecha <= rango.hasta &&
          s.estado !== 'cancelada',
      )
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map(sinSecretos)
  }

  // ---------- el equipo pide a nombre de un cliente que llamó ----------

  /** Guarda un paso de `por-equipo.ts`: estado y evento en una sola escritura. */
  private pasoPorEquipo<T>(paso: PasoPorEquipo<T>): ResultadoRepo<T> {
    if (paso.estado && paso.evento) {
      const bitacora = this.leer().bitacora
      this.guardar({ ...paso.estado, bitacora: [...bitacora, this.evento(paso.evento)] })
    }
    return paso.resultado
  }

  async crearClientePorEquipo(input: ClientePorEquipoInput, actor: Actor): Promise<ResultadoRepo<Cliente>> {
    const deps = { ahora: this.ahora(), id: this.generarId() }
    return this.pasoPorEquipo(crearClientePorEquipoEn(this.leer(), input, actor, deps))
  }

  async crearSolicitudPorEquipo(
    input: NuevaSolicitudPorEquipoInput,
    actor: Actor,
  ): Promise<ResultadoRepo<Solicitud>> {
    const deps = { ahora: this.ahora(), id: this.generarId(), token: tokenSeguro() }
    return this.pasoPorEquipo(crearSolicitudPorEquipoEn(this.leer(), input, actor, deps))
  }

  async completarCuentaCliente(
    clienteId: string,
    input: CompletarCuentaInput,
    actor: Actor,
  ): Promise<ResultadoRepo<Cliente>> {
    return this.pasoPorEquipo(completarCuentaClienteEn(this.leer(), clienteId, input, actor, this.ahora()))
  }

  // ---------- «Fixer elige» y «Con ofertas» (lógica en ./modos.ts) ----------

  async listarTrabajosCerca(actor: Actor): Promise<TrabajoVisible[]> {
    return modos.trabajosCercaEn(this.estadoLectura(), actor, this.ahora())
  }
  async listarOfrecimientos(actor: Actor): Promise<TrabajoVisible[]> {
    return modos.ofrecimientosEn(this.estadoLectura(), actor, this.ahora())
  }
  async ofertar(solicitudId: string, input: NuevaOfertaInput, actor: Actor): Promise<ResultadoRepo<TrabajoVisible>> {
    return this.paso(modos.ofertarEn(this.estadoLectura(), solicitudId, input, actor, this.ahora(), this.config))
  }
  async retirarOferta(solicitudId: string, ofertaId: string, actor: Actor): Promise<ResultadoRepo<TrabajoVisible>> {
    return this.paso(modos.retirarOfertaEn(this.estadoLectura(), solicitudId, ofertaId, actor, this.ahora(), this.config))
  }
  async responderOfrecimiento(
    solicitudId: string,
    input: RespuestaOfrecimientoInput,
    actor: Actor,
  ): Promise<ResultadoRepo<{ asignada: boolean }>> {
    return this.paso(
      modos.responderOfrecimientoEn(this.estadoLectura(), solicitudId, input, actor, this.ahora(), this.config),
    )
  }
  async listarOfertas(solicitudId: string, actor: Actor): Promise<ResultadoRepo<OfertaVisible[]>> {
    return modos.ofertasEn(this.estadoLectura(), solicitudId, actor, this.ahora())
  }
  async candidatasParaOfrecer(solicitudId: string, actor: Actor): Promise<ResultadoRepo<CandidataVisible[]>> {
    return modos.candidatasEn(this.estadoLectura(), solicitudId, actor)
  }
  async perfilesPersonal(ids: string[]): Promise<PerfilPersonal[]> {
    return modos.perfilesEn(this.estadoLectura(), ids)
  }

  // ---------- pedir en 1 toque (lógica en ./pedido-rapido.ts) ----------

  async listarPreferenciasHogar(clienteId: string): Promise<PreferenciaHogar[]> {
    return rapido.preferenciasEn(this.leer(), clienteId)
  }
  async guardarPreferenciaHogar(
    hogarId: string,
    input: PreferenciaHogarInput,
    actor: Actor,
  ): Promise<ResultadoRepo<PreferenciaHogar>> {
    return this.paso(rapido.guardarPreferenciaEn(this.leer(), hogarId, input, actor, this.ahora()))
  }
  async listarFavoritas(clienteId: string): Promise<Favorita[]> {
    return rapido.favoritasEn(this.leer(), clienteId)
  }
  async marcarFavorita(proveedorId: string, actor: Actor): Promise<ResultadoRepo<Favorita[]>> {
    return this.paso(rapido.marcarFavoritaEn(this.estadoLectura(), proveedorId, actor, this.ahora(), this.config))
  }
  async quitarFavorita(proveedorId: string, actor: Actor): Promise<ResultadoRepo<Favorita[]>> {
    return this.paso(rapido.quitarFavoritaEn(this.leer(), proveedorId, actor, this.ahora()))
  }
  async crearRecurrencia(input: NuevaRecurrenciaInput, actor: Actor): Promise<ResultadoRepo<Recurrencia>> {
    const deps = { ahora: this.ahora(), id: this.generarId(), config: this.config }
    return this.paso(rapido.crearRecurrenciaEn(this.leer(), input, actor, deps))
  }
  async listarRecurrencias(clienteId: string): Promise<Recurrencia[]> {
    return rapido.recurrenciasEn(this.estadoLectura(), clienteId)
  }
  async cambiarRecurrencia(id: string, cambio: CambioRecurrencia, actor: Actor): Promise<ResultadoRepo<Recurrencia>> {
    return this.paso(rapido.cambiarRecurrenciaEn(this.estadoLectura(), id, cambio, actor, this.ahora()))
  }

  async obtenerServicioParaProveedor(solicitudId: string, proveedorId: string): Promise<Solicitud | null> {
    const s = await this.obtenerSolicitud(solicitudId)
    if (!s || s.proveedorId !== proveedorId) return null
    return s
  }
}
