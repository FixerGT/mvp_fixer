import {
  SERVICIOS_INICIALES,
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
  decidirVerificacion as decidirVerificacionDominio,
  type PuntoVerificacion,
  pendientesDeVencer,
  proveedorDesdePostulacion,
  referenciaPostulacion,
  aleatorioReferencia,
  agregarNotaPostulacion as agregarNotaDominio,
  actualizarDatosProveedor,
  actualizarNombreCliente,
  actualizarNombreEquipo,
  misDatosDe,
  avisoCodigoAcceso,
  avisosDeAccion,
  crearPostulacion as crearPostulacionDominio,
  postulacionParaQuienLaEnvio,
  eventoProveedorAprobado,
  puedeGestionarPostulaciones,
  revisarArchivo,
  telefonoOcultoAviso,
  vistaSeguimientoPorEnlace,
  type AvisoEnBandeja,
  type AvisoNuevo,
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
  type Disponibilidad,
  type DisponibilidadInput,
  type Ganancias,
  type TrabajoVisible,
  type AvisoCliente,
  type CalificacionProveedor,
  type CalendarioDespacho,
  type FichaCliente,
  type FiltroReporte,
  type ReporteOperacion,
  cotizarAlCrear,
  type PagoPersonal,
  type Tarifario,
  derivadosDeTransicion,
  gastarCreditos,
  hoyEnGuatemala as hoyGt,
  type TipoCuenta,
} from '@fixer/domain'
import type { ZodError } from 'zod'
import type {
  AccesoVerificado,
  ConversacionEnLista,
  DetalleConversacion,
  EntradaWhatsapp,
  EstadoEntradaWhatsapp,
  ArchivoSubido,
  CodigoEnviado,
  SubirArchivoInput,
  FiltroPostulaciones,
  FiltroSolicitudes,
  FixerRepository,
  GuardarMisDatosInput,
  MisDatos,
  ResultadoRepo,
  Conversacion,
  MensajeEnviado,
  CandidataVisible,
  NuevaOfertaInput,
  RespuestaOfrecimientoInput,
  AgendaPersonal,
  CalificacionesPersonal,
  RangoFechas,
  SugerenciaVisible,
} from '../repositorio'
import * as modos from './modos'
import * as operacion from './operacion'
import * as rapido from './pedido-rapido'
import * as acceso from './acceso'
import * as bc from './bc'
import * as diaADia from './personal'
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
  /** Disponibilidad del personal (días, turnos, municipios, pausa). Si falta, `disponibilidadPorDefecto`. */
  disponibilidades?: Record<string, Disponibilidad>
  /** «Limpieza de siempre» de cada casa. */
  preferenciasHogar?: PreferenciaHogar[]
  /** Favoritas por cliente. */
  favoritas?: Record<string, Favorita[]>
  /** Limpiezas fijas (cada semana o cada 15 días). */
  recurrencias?: Recurrencia[]
  /** Avisos leídos por cuenta (`cliente:<id>` o `proveedor:<id>`). Los avisos salen de la bitácora. */
  avisosLeidos?: Record<string, string[]>
  /** Avisos que se mandarían por WhatsApp (bandeja de salida). Solo los últimos. */
  avisos?: AvisoEnBandeja[]
  /** Lista de espera, créditos, quejas, facturas, liquidaciones, tarifarios y pago al personal. */
  bc?: bc.ColeccionesBc
}

/** Cuántos avisos guarda la demo en el navegador. */
const MAX_AVISOS_DEMO = 200

export interface OpcionesMock {
  almacen: Almacen
  semilla: () => EstadoDemo
  config?: FixoConfig
  /** ISO UTC; por defecto reloj real. */
  reloj?: () => string
  generarId?: () => string
  /** Código de acceso de 6 dígitos; en pruebas se fija para no depender del azar. */
  generarCodigoAcceso?: () => string
  /**
   * Calcula el precio con el tarifario al crear la solicitud (nace confirmada con su pago pendiente).
   * Apagado por defecto: la web lo enciende cuando el pedido migra al precio automático.
   */
  precioAutomatico?: boolean
}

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

   // ---------- módulos de la BC (lógica en ./bc.ts) ----------

  private colBc(e: EstadoDemo): bc.ColeccionesBc {
    return { ...bc.COLECCIONES_VACIAS(), ...(e.bc ?? {}) }
  }

  private ctxBc(actor: Actor): bc.Ctx {
    return { ahora: this.ahora(), generarId: () => this.generarId(), actor, config: this.config }
  }

  /** Guarda los cambios de un paso de `bc.ts` y devuelve el valor. */
  private pasoBc<T>(e: EstadoDemo, r: bc.Salida<T>): ResultadoRepo<T> {
    if (!r.ok) return r
    if (Object.keys(r.cambios).length) this.guardar({ ...e, bc: bc.aplicarCambios(this.colBc(e), r.cambios) })
    return { ok: true, valor: r.valor }
  }

  async tarifarioVigente() {
    return bc.tarifarioVigenteEn(this.colBc(this.estadoLectura()), hoyGt(new Date(this.ahora())))
  }
  async listarTarifarios(actor: Actor): Promise<ResultadoRepo<Tarifario[]>> {
    if (actor.tipo !== 'agente' && actor.tipo !== 'admin')
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo nuestro equipo puede hacer esto.' } }
    return { ok: true, valor: bc.listaDeTarifarios(this.colBc(this.estadoLectura())) }
  }
  async crearTarifario(input: unknown, actor: Actor) {
    const e = this.leer()
    return this.pasoBc(e, bc.crearTarifario(this.colBc(e), input, hoyGt(new Date(this.ahora())), this.ctxBc(actor)))
  }

  async anotarListaEspera(input: unknown, actor: Actor | null) {
    const e = this.leer()
    const t = bc.tarifarioVigenteEn(this.colBc(e), hoyGt(new Date(this.ahora())))
    const ctx = this.ctxBc(actor ?? { tipo: 'sistema', id: 'sistema', nombre: 'Fixer' })
    return this.pasoBc(e, bc.anotarListaEspera(this.colBc(e), input, ctx, t))
  }
  async listarListaEspera(actor: Actor) {
    return bc.listarListaEspera(this.colBc(this.estadoLectura()), actor)
  }
  async marcarListaEsperaAvisada(ids: string[], actor: Actor) {
    const e = this.leer()
    return this.pasoBc(e, bc.marcarAvisadas(this.colBc(e), ids, this.ctxBc(actor)))
  }

  async listarCreditos(clienteId: string, actor: Actor) {
    return bc.listarCreditos(this.colBc(this.estadoLectura()), clienteId, actor, this.ahora())
  }
  async otorgarCredito(input: unknown, actor: Actor) {
    const e = this.leer()
    const id = (input as { clienteId?: string } | null)?.clienteId
    return this.pasoBc(e, bc.otorgarCredito(input, this.ctxBc(actor), (e.clientes ?? []).some((c) => c.id === id)))
  }

  async registrarQueja(input: unknown, actor: Actor) {
    const e = this.leer()
    return this.pasoBc(e, bc.registrarQueja(this.colBc(e), input, 'web', this.ctxBc(actor), e.solicitudes))
  }
  async listarQuejas(actor: Actor) {
    return bc.listarQuejas(this.colBc(this.estadoLectura()), actor)
  }
  async acusarQueja(id: string, actor: Actor) {
    const e = this.leer()
    return this.pasoBc(e, bc.acusarQuejaEn(this.colBc(e), id, this.ctxBc(actor)))
  }
  async resolverQueja(id: string, resolucion: string, actor: Actor) {
    const e = this.leer()
    return this.pasoBc(e, bc.resolverQuejaEn(this.colBc(e), id, resolucion, this.ctxBc(actor)))
  }

  async obtenerDatosFactura(clienteId: string, actor: Actor) {
    return bc.leerDatosFactura(this.colBc(this.estadoLectura()), clienteId, actor)
  }
  async guardarDatosFactura(clienteId: string, input: unknown, actor: Actor) {
    return this.pasoBc(this.leer(), bc.guardarDatosFacturaEn(clienteId, input, actor))
  }
  async listarFacturas(actor: Actor) {
    return bc.listarFacturasEn(this.colBc(this.estadoLectura()), actor)
  }
  async facturaDeSolicitud(solicitudId: string, actor: Actor) {
    const e = this.estadoLectura()
    return bc.facturaDe(this.colBc(e), e.solicitudes.find((x) => x.id === solicitudId), actor)
  }
  async emitirFactura(id: string, input: unknown, actor: Actor) {
    const e = this.leer()
    return this.pasoBc(e, bc.emitirFactura(this.colBc(e), id, input, this.ctxBc(actor)))
  }
  async anularFactura(id: string, actor: Actor) {
    const e = this.leer()
    return this.pasoBc(e, bc.anularFacturaEn(this.colBc(e), id, this.ctxBc(actor)))
  }

  async obtenerPagoPersonal(actor: Actor): Promise<ResultadoRepo<PagoPersonal>> {
    if (actor.tipo !== 'agente' && actor.tipo !== 'admin')
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo nuestro equipo puede hacer esto.' } }
    return { ok: true, valor: this.colBc(this.estadoLectura()).pagoPersonal }
  }
  async guardarPagoPersonal(input: unknown, actor: Actor) {
    const e = this.leer()
    return this.pasoBc(e, bc.guardarPagoPersonal(input, this.ctxBc(actor)))
  }
  async generarLiquidaciones(actor: Actor) {
    const e = this.leer()
    return this.pasoBc(e, bc.generarLiquidaciones(this.colBc(e), e.solicitudes, hoyGt(new Date(this.ahora())), this.ctxBc(actor)))
  }
  async listarLiquidaciones(actor: Actor) {
    return bc.listarLiquidaciones(this.colBc(this.estadoLectura()), actor)
  }
  async misLiquidaciones(personaId: string, actor: Actor) {
    return bc.misLiquidaciones(this.colBc(this.estadoLectura()), personaId, actor)
  }
  async aprobarLiquidacion(id: string, actor: Actor) {
    const e = this.leer()
    return this.pasoBc(e, bc.aprobarLiquidacionEn(this.colBc(e), id, this.ctxBc(actor)))
  }
  async pagarLiquidacion(id: string, referencia: string, actor: Actor) {
    const e = this.leer()
    return this.pasoBc(e, bc.pagarLiquidacionEn(this.colBc(e), id, referencia, this.ctxBc(actor)))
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
        if (e.version === 1) {
          // Navegadores con el catálogo anterior: se renueva con los paquetes de hoy.
          const vigente = e.servicios.some((s) => s.id === 'express') ? e : { ...e, servicios: [...SERVICIOS_INICIALES] }
          return acceso.completarTelefonosEquipo(vigente, this.op.semilla)
        }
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
    const creada = crearSolicitud(
      datos,
      { id: this.generarId(), codigo: `FX-${String(contador).padStart(4, '0')}`, token: tokenSeguro() },
      { actor, ahora: this.ahora(), clienteId: actor.id, hogarSnapshot, config: this.config },
    )
    let { solicitud } = creada
    const { evento } = creada
    if (this.op.precioAutomatico) {
      const t = bc.tarifarioVigenteEn(this.colBc(e), hoyGt(new Date(this.ahora())))
      const r = cotizarAlCrear(solicitud, { patio: p.data.patio, modalidad: p.data.modalidad }, this.ahora(), t)
      if (!r.ok) return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje: r.mensaje, campos: { motivo: r.motivo } } }
      solicitud = r.solicitud
    }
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
    // El enlace se puede reenviar: sin ubicaciones ni fotos (igual que la API).
    return s ? vistaSeguimientoPorEnlace(sinSecretos(s)) : null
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
      disponibilidades: diaADia.disponibilidadesEn(e, this.ahora()),
      creditos: this.colBc(e).creditos,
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
    const nueva = r.valor.solicitud
    const personal = nueva.proveedorId
      ? (e.proveedores.find((x) => x.id === nueva.proveedorId)?.nombre ?? null)
      : null
    const col = this.colBc(e)
    const der = derivadosDeTransicion(s, nueva, r.valor.evento, {
      ahora: this.ahora(),
      generarId: () => this.generarId(),
      datosFactura: col.datosFactura[nueva.clienteId] ?? null,
      yaTieneFactura: col.facturas.some((f) => f.solicitudId === nueva.id && f.estado !== 'anulada'),
      tarifario: bc.tarifarioVigenteEn(col, nueva.fecha),
    })
    const nuevaBc = bc.aplicarCambios(
      { ...col, creditos: gastarCreditos(col.creditos, der.usosCredito) },
      { creditos: der.creditosNuevos, facturas: der.factura ? [der.factura] : undefined },
    )
    const conCambio = sinPosicionesTerminadas({
      ...e,
      bc: nuevaBc,
      solicitudes: e.solicitudes.map((x) => (x.id === id ? nueva : x)),
      bitacora: [...e.bitacora, this.evento(r.valor.evento)],
    })
    this.guardar(this.conAvisos(conCambio, avisosDeAccion(p.data.tipo, s, nueva, personal)))
    return { ok: true, valor: sinSecretos(nueva) }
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
      if (existente) return { ok: true, valor: postulacionParaQuienLaEnvio(existente) }
    }

    const ahora = this.ahora()
    const referencia = referenciaPostulacion(hoyEnGuatemala(new Date(ahora)), aleatorioReferencia())
    const { postulacion, evento } = crearPostulacionDominio(p.data, { id: this.generarId(), ahora, referencia })
    this.guardar({
      ...e,
      postulaciones: [...(e.postulaciones ?? []), postulacion],
      idempotencia: { ...e.idempotencia, [p.data.idempotencyKey]: postulacion.id },
      bitacora: [...e.bitacora, this.evento(evento)],
    })
    return { ok: true, valor: postulacion }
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

  async exportarMisDatos(actor: Actor): Promise<ResultadoRepo<Record<string, unknown>>> {
    if (actor.tipo !== 'cliente')
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo el titular de la cuenta puede hacer esto.' } }
    const e = this.leer()
    const cliente = (e.clientes ?? []).find((x) => x.id === actor.id)
    if (!cliente) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos tu cuenta.' } }
    return {
      ok: true,
      valor: {
        generadoEn: this.ahora(),
        cuenta: { nombre: cliente.nombre, telefono: cliente.telefono, correo: cliente.correo ?? null },
        casas: (e.hogares ?? []).filter((h) => h.clienteId === actor.id),
        servicios: e.solicitudes.filter((s) => s.clienteId === actor.id).map(({ token: _t, ...s }) => s),
      },
    }
  }

  // ───── WhatsApp y Sofía: en modo de muestra no hay WhatsApp; la bandeja enseña dos conversaciones de ejemplo. ─────

  async iniciarEntradaWhatsapp(_input: { tipo: TipoCuenta; telefono: string }): Promise<ResultadoRepo<EntradaWhatsapp>> {
    return { ok: false, error: { codigo: 'NO_IMPLEMENTADO', mensaje: 'Entrar con WhatsApp no está disponible en la versión de muestra. Usa el código.' } }
  }

  async consultarEntradaWhatsapp(_input: { retoId: string; reclamo: string; totp?: string }): Promise<ResultadoRepo<EstadoEntradaWhatsapp>> {
    return { ok: true, valor: { estado: 'vencido' } }
  }

  private conversacionesDemo(): DetalleConversacion[] {
    const hace = (min: number) => new Date(Date.parse(this.ahora()) - min * 60_000).toISOString()
    return [
      {
        id: 'demo-conv-1', estado: 'equipo', tomadaPor: null, motivoPase: 'Cliente molesto', actualizadaEn: hace(4), telefonoOculto: '••••••34', nombre: 'Ana',
        ultimoMensaje: 'Esto es una vergüenza, quiero hablar con alguien', ventanaAbierta: true,
        mensajes: [
          { id: 'm1', rol: 'cliente', texto: 'La persona que fue ayer dejó el baño sucio', creadoEn: hace(9), herramientas: [], guardas: [] },
          { id: 'm2', rol: 'sofia', texto: 'Lamento lo ocurrido. Un compañero del equipo le escribe en un momento.', creadoEn: hace(8), herramientas: [{ nombre: 'pasar_a_persona', ok: true }], guardas: [] },
        ],
      },
      {
        id: 'demo-conv-2', estado: 'sofia', tomadaPor: null, motivoPase: null, actualizadaEn: hace(55), telefonoOculto: '••••••77', nombre: null,
        ultimoMensaje: 'Gracias, ya reservo desde el enlace', ventanaAbierta: true,
        mensajes: [
          { id: 'm3', rol: 'cliente', texto: 'Cuánto cuesta un Express para 2 cuartos y 1 baño?', creadoEn: hace(60), herramientas: [], guardas: [] },
          { id: 'm4', rol: 'sofia', texto: 'Su limpieza cuesta Q439, con IVA incluido.', creadoEn: hace(59), herramientas: [{ nombre: 'cotizar_limpieza', ok: true }], guardas: [] },
        ],
      },
    ]
  }

  async listarConversaciones(actor: Actor): Promise<ResultadoRepo<ConversacionEnLista[]>> {
    if (actor.tipo !== 'admin' && actor.tipo !== 'agente') return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo nuestro equipo puede ver las conversaciones.' } }
    return { ok: true, valor: this.conversacionesDemo().map(({ mensajes: _m, ventanaAbierta: _v, ...c }) => c) }
  }

  async obtenerConversacion(id: string, actor: Actor): Promise<ResultadoRepo<DetalleConversacion>> {
    if (actor.tipo !== 'admin' && actor.tipo !== 'agente') return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo nuestro equipo puede ver las conversaciones.' } }
    const c = this.conversacionesDemo().find((x) => x.id === id)
    return c ? { ok: true, valor: c } : { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos esa conversación.' } }
  }

  private noHayWhatsapp(): { ok: false; error: { codigo: 'NO_IMPLEMENTADO'; mensaje: string } } {
    return { ok: false, error: { codigo: 'NO_IMPLEMENTADO', mensaje: 'WhatsApp no está activo en la versión de muestra.' } }
  }
  async tomarConversacion(_id: string, _actor: Actor) { return this.noHayWhatsapp() }
  async devolverConversacionASofia(_id: string, _actor: Actor) { return this.noHayWhatsapp() }
  async cerrarConversacion(_id: string, _actor: Actor) { return this.noHayWhatsapp() }
  async responderConversacion(_id: string, _texto: string, _actor: Actor) { return this.noHayWhatsapp() }

  /** Demostración: el segundo paso no protege nada en modo de muestra, solo deja ver la pantalla. */
  private segundoPasoActivo = false

  async estadoSegundoPaso(_actor: Actor): Promise<ResultadoRepo<{ activo: boolean; obligatorio?: boolean }>> {
    return { ok: true, valor: { activo: this.segundoPasoActivo } }
  }

  async iniciarSegundoPaso(_actor: Actor): Promise<ResultadoRepo<{ secreto: string; otpauth: string }>> {
    const secreto = 'DEMOSECRETODEMOSECRETODEMOSECRET'
    return { ok: true, valor: { secreto, otpauth: `otpauth://totp/Fixer%3ADemo?secret=${secreto}&issuer=Fixer` } }
  }

  async confirmarSegundoPaso(_actor: Actor, codigo: string): Promise<ResultadoRepo<{ activo: true }>> {
    if (!/^\d{6}$/.test(codigo))
      return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa el código.', campos: { codigo: 'Son 6 dígitos.' } } }
    this.segundoPasoActivo = true
    return { ok: true, valor: { activo: true } }
  }

  async borrarMiCuenta(actor: Actor): Promise<ResultadoRepo<{ borrada: true }>> {
    if (actor.tipo !== 'cliente')
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo el titular de la cuenta puede hacer esto.' } }
    const e = this.leer()
    const abiertos = e.solicitudes.some(
      (s) => s.clienteId === actor.id && !['cerrada', 'cancelada'].includes(s.estado),
    )
    if (abiertos)
      return { ok: false, error: { codigo: 'ESTADO_INVALIDO', mensaje: 'Tienes un servicio en marcha. Podrás borrar tu cuenta cuando termine.' } }
    this.guardar({
      ...e,
      clientes: (e.clientes ?? []).map((c) => (c.id === actor.id ? { ...c, nombre: 'Cuenta eliminada', telefono: `eliminada-${actor.id}`, correo: null } : c)),
      hogares: (e.hogares ?? []).map((h) => (h.clienteId === actor.id ? { ...h, alias: 'Casa eliminada', archivada: true } : h)),
    })
    return { ok: true, valor: { borrada: true } }
  }

  async decidirVerificacionPersonal(
    id: string,
    punto: PuntoVerificacion,
    decision: { estado: 'aprobado' | 'rechazado'; nota?: string; archivoId?: string | null; referenciasConfirmadas?: number },
    actor: Actor,
  ): Promise<ResultadoRepo<Postulacion>> {
    if (!puedeGestionarPostulaciones(actor))
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo el equipo puede verificar al personal.' } }
    const e = this.leer()
    const p = (e.postulaciones ?? []).find((x) => x.id === id)
    if (!p) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la postulación.' } }
    const r = decidirVerificacionDominio(p, punto, decision, { actor, ahora: this.ahora() })
    if (!r.ok) return { ok: false, error: { codigo: 'ESTADO_INVALIDO', mensaje: r.error } }
    this.guardar({
      ...e,
      postulaciones: (e.postulaciones ?? []).map((x) => (x.id === id ? r.valor.postulacion : x)),
      bitacora: [...e.bitacora, this.evento(r.valor.evento)],
    })
    return { ok: true, valor: r.valor.postulacion }
  }

  async moverPostulacion(
    id: string,
    etapa: EtapaPostulacion,
    actor: Actor,
    opciones?: { nota?: string; motivoRechazo?: string },
  ): Promise<ResultadoRepo<Postulacion>> {
    if (!puedeGestionarPostulaciones(actor))
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo el equipo puede mover postulaciones.' } }

    const e = this.leer()
    const p = (e.postulaciones ?? []).find((x) => x.id === id)
    if (!p) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la postulación.' } }

    const ahora = this.ahora()
    const r = moverPostulacionDominio(p, etapa, {
      actor,
      ahora,
      motivoRechazo: opciones?.motivoRechazo,
      nota: opciones?.nota,
    })
    if (!r.ok) return { ok: false, error: { codigo: 'ESTADO_INVALIDO', mensaje: r.error } }

    // Si se aprueba, nace la persona del personal y se llena proveedorId, en una sola escritura.
    let proveedor: Proveedor | null = null
    let final = r.valor.postulacion
    if (etapa === 'aprobada') {
      if (e.proveedores.some((x) => x.telefono === p.telefono)) {
        const mensaje = 'Ya hay una persona del personal con ese teléfono.'
        return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje, campos: { telefono: mensaje } } }
      }
      proveedor = proveedorDesdePostulacion(final, this.generarId(), ahora)
      final = { ...final, proveedorId: proveedor.id }
    }

    this.guardar({
      ...e,
      postulaciones: (e.postulaciones ?? []).map((x) => (x.id === id ? final : x)),
      proveedores: proveedor ? [...e.proveedores, proveedor] : e.proveedores,
      bitacora: [
        ...e.bitacora,
        this.evento(r.valor.evento),
        ...(proveedor ? [this.evento(eventoProveedorAprobado(proveedor, actor, ahora))] : []),
      ],
    })
    return { ok: true, valor: final }
  }

  async agregarNotaPostulacion(id: string, texto: string, actor: Actor): Promise<ResultadoRepo<Postulacion>> {
    if (!puedeGestionarPostulaciones(actor))
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo el equipo puede agregar notas.' } }
    const e = this.leer()
    const p = (e.postulaciones ?? []).find((x) => x.id === id)
    if (!p) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la postulación.' } }
    const r = agregarNotaDominio(p, texto, { actor, ahora: this.ahora() })
    if (!r.ok) {
      const { codigo, mensaje } = r.error
      return {
        ok: false,
        error: codigo === 'DATOS_INVALIDOS' ? { codigo, mensaje, campos: {} } : { codigo, mensaje },
      }
    }
    this.guardar({
      ...e,
      postulaciones: (e.postulaciones ?? []).map((x) => (x.id === id ? r.valor.postulacion : x)),
      bitacora: [...e.bitacora, this.evento(r.valor.evento)],
    })
    return { ok: true, valor: r.valor.postulacion }
  }

  // ---------- archivos: el mock revisa tipo y tamaño y guarda solo los metadatos ----------

  async subirArchivo(input: SubirArchivoInput): Promise<ResultadoRepo<ArchivoSubido>> {
    const tipoMime = input.archivo.type
    const tamanoBytes = input.archivo.size
    const r = revisarArchivo(input.proposito, { tipoMime, tamanoBytes })
    if (!r.ok) {
      return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje: r.mensaje, campos: { archivo: r.mensaje } } }
    }
    const nombre = input.nombre.slice(-120)
    return { ok: true, valor: { archivoId: this.generarId(), nombre, tipoMime, tamanoBytes } }
  }

  /** En el mock no se guarda el contenido: no hay nada que abrir. */
  async enlaceArchivo(_archivoId: string): Promise<string | null> {
    return null
  }

  // ---------- avisos: bandeja de salida (WhatsApp simulado) ----------

  async listarBandejaAvisos(): Promise<AvisoEnBandeja[]> {
    return (this.leer().avisos ?? []).slice().reverse()
  }

  /** Agrega avisos a la bandeja, con el teléfono oculto. No guarda. */
  private conAvisos<E extends EstadoDemo>(e: E, nuevos: AvisoNuevo[]): E {
    if (!nuevos.length) return e
    const ahora = this.ahora()
    const telefonoDe = (a: AvisoNuevo): string => {
      const d = a.destino
      if (d.tipo === 'telefono') return d.telefono
      if (d.tipo === 'cliente') return (e.clientes ?? []).find((c) => c.id === d.id)?.telefono ?? ''
      return e.proveedores.find((x) => x.id === d.id)?.telefono ?? ''
    }
    const guardados: AvisoEnBandeja[] = nuevos.map((a) => ({
      id: this.generarId(),
      creadoEn: ahora,
      tipo: a.tipo,
      canal: 'whatsapp',
      estado: 'bandeja',
      destino: {
        tipo: a.destino.tipo,
        id: a.destino.tipo === 'telefono' ? null : a.destino.id,
        telefono: telefonoOcultoAviso(telefonoDe(a)),
      },
      solicitudId: a.solicitudId,
      texto: a.texto,
      enlace: a.enlace,
    }))
    return { ...e, avisos: [...(e.avisos ?? []), ...guardados].slice(-MAX_AVISOS_DEMO) }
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
    const paso = acceso.solicitarCodigo(this.leer(), input, this.depsAcceso)
    // El código «sale» por WhatsApp: queda en la bandeja de salida, oculto.
    if (paso.estado && paso.resultado.ok) {
      paso.estado = this.conAvisos(paso.estado, [avisoCodigoAcceso(input.telefono)])
    }
    return this.pasoAcceso(paso)
  }

  async verificarCodigo(input: VerificarCodigoInput): Promise<ResultadoRepo<AccesoVerificado>> {
    return this.pasoAcceso(acceso.verificarCodigo(this.leer(), input, this.depsAcceso))
  }

  /**
   * Abre la puerta cuando el servidor ya comprobó el código del piloto.
   * El código que escribió la persona no se guarda ni se muestra.
   */
  async entrarConCodigoDePiloto(
    input: Pick<VerificarCodigoInput, 'tipo' | 'telefono'>,
  ): Promise<ResultadoRepo<AccesoVerificado>> {
    const ahora = this.ahora()
    const codigo = acceso.codigoAleatorio()
    const e = this.leer()
    const expiraEn = new Date(Date.parse(ahora) + 10 * 60_000).toISOString()
    const codigosAcceso = (e.codigosAcceso ?? []).map((c) =>
      c.tipo === input.tipo && c.telefono === input.telefono && !c.usado ? { ...c, usado: true } : c,
    )
    this.guardar({
      ...e,
      codigosAcceso: [
        ...codigosAcceso,
        {
          tipo: input.tipo,
          telefono: input.telefono,
          codigo,
          creadoEn: ahora,
          expiraEn,
          intentos: 0,
          usado: false,
        },
      ],
    })
    return this.verificarCodigo({ tipo: input.tipo, telefono: input.telefono, codigo })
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

  async obtenerMisDatos(actor: Actor): Promise<MisDatos | null> {
    const e = this.leer()
    if (actor.tipo === 'cliente') {
      const c = (e.clientes ?? []).find((x) => x.id === actor.id)
      return c ? misDatosDe(c, 'cliente') : null
    }
    if (actor.tipo === 'proveedor') {
      const p = e.proveedores.find((x) => x.id === actor.id)
      return p ? misDatosDe(p, 'proveedor') : null
    }
    if (actor.tipo === 'admin' || actor.tipo === 'agente') {
      const u = e.usuarios.find((x) => x.id === actor.id)
      return u ? misDatosDe(u, 'equipo') : null
    }
    return null
  }

  async guardarMisDatos(input: GuardarMisDatosInput, actor: Actor): Promise<ResultadoRepo<MisDatos>> {
    const e = this.leer()
    const ctx = { actor, ahora: this.ahora() }
    if (actor.tipo === 'proveedor') {
      const actual = e.proveedores.find((x) => x.id === actor.id)
      if (!actual) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos tu cuenta.' } }
      const r = actualizarDatosProveedor(actual, input, ctx)
      if (!r.ok) return r
      const nuevo = r.valor.valor
      if (e.proveedores.some((x) => x.id !== nuevo.id && x.telefono === nuevo.telefono)) {
        const mensaje = 'Ese teléfono ya es de otra persona.'
        return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje, campos: { telefono: mensaje } } }
      }
      if (r.valor.evento) {
        this.guardar({
          ...e,
          proveedores: e.proveedores.map((x) => (x.id === nuevo.id ? nuevo : x)),
          bitacora: [...e.bitacora, this.evento(r.valor.evento)],
        })
      }
      return { ok: true, valor: misDatosDe(nuevo, 'proveedor') }
    }
    if (actor.tipo === 'cliente') {
      const actual = (e.clientes ?? []).find((x) => x.id === actor.id)
      if (!actual) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos tu cuenta.' } }
      const r = actualizarNombreCliente(actual, input, ctx)
      if (!r.ok) return r
      const nuevo = r.valor.valor
      if (r.valor.evento) {
        this.guardar({
          ...e,
          clientes: (e.clientes ?? []).map((x) => (x.id === nuevo.id ? nuevo : x)),
          bitacora: [...e.bitacora, this.evento(r.valor.evento)],
        })
      }
      return { ok: true, valor: misDatosDe(nuevo, 'cliente') }
    }
    if (actor.tipo === 'admin' || actor.tipo === 'agente') {
      const actual = e.usuarios.find((x) => x.id === actor.id)
      if (!actual) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos tu cuenta.' } }
      const r = actualizarNombreEquipo(actual, input, ctx)
      if (!r.ok) return r
      const nuevo = r.valor.valor
      if (r.valor.evento) {
        this.guardar({
          ...e,
          usuarios: e.usuarios.map((x) => (x.id === nuevo.id ? nuevo : x)),
          bitacora: [...e.bitacora, this.evento(r.valor.evento)],
        })
      }
      return { ok: true, valor: misDatosDe(nuevo, 'equipo') }
    }
    return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo puedes cambiar tus propios datos.' } }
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
    return modos.candidatasEn(this.estadoLectura(), solicitudId, actor, this.ahora())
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

  // ---------- día a día del personal (lógica en ./personal.ts) ----------

  async obtenerDisponibilidad(proveedorId: string, actor: Actor): Promise<ResultadoRepo<Disponibilidad>> {
    return diaADia.obtenerDisponibilidadEn(this.leer(), proveedorId, actor, this.ahora())
  }
  async guardarDisponibilidad(input: DisponibilidadInput, actor: Actor): Promise<ResultadoRepo<Disponibilidad>> {
    return this.paso(diaADia.guardarDisponibilidadEn(this.leer(), input, actor, this.ahora()))
  }
  async gananciasPersonal(proveedorId: string, actor: Actor): Promise<ResultadoRepo<Ganancias>> {
    return diaADia.gananciasEn(this.estadoLectura(), proveedorId, actor, this.ahora(), this.config)
  }
  async calificacionesPersonal(proveedorId: string, actor: Actor): Promise<ResultadoRepo<CalificacionesPersonal>> {
    return diaADia.calificacionesEn(this.estadoLectura(), proveedorId, actor, this.config)
  }
  async agendaPersonal(proveedorId: string, actor: Actor): Promise<ResultadoRepo<AgendaPersonal>> {
    return diaADia.agendaEn(this.estadoLectura(), proveedorId, actor, this.ahora(), this.config)
  }
  async calendarioPersonal(proveedorId: string, actor: Actor) {
    const eventos = diaADia.eventosCalendarioEn(
      this.estadoLectura(),
      proveedorId,
      actor,
      this.ahora(),
      this.config,
    )
    if (!eventos.ok) return eventos
    return { ok: true as const, valor: { url: null, eventos: eventos.valor } }
  }
  async estadoPostulacionPropia(token?: string) {
    return acceso.estadoPostulacionPropia(this.leer(), token, this.ahora())
  }

  // ---------- operación del equipo (lógica en ./operacion.ts) ----------

  async sugerenciasAsignacion(solicitudId: string, actor: Actor): Promise<ResultadoRepo<SugerenciaVisible[]>> {
    return operacion.sugerenciasEn(this.estadoLectura(), solicitudId, actor, this.config)
  }
  async calendarioDespacho(rango: RangoFechas, actor: Actor): Promise<ResultadoRepo<CalendarioDespacho>> {
    return operacion.calendarioEn(this.estadoLectura(), rango, actor, this.config)
  }
  async fichaCliente(clienteId: string, actor: Actor): Promise<ResultadoRepo<FichaCliente>> {
    return operacion.fichaClienteEn(this.estadoLectura(), clienteId, actor)
  }
  async reporteOperacion(filtro: FiltroReporte, actor: Actor): Promise<ResultadoRepo<ReporteOperacion>> {
    return operacion.reporteEn(this.estadoLectura(), filtro, actor)
  }
  async reenviarAviso(solicitudId: string, actor: Actor): Promise<ResultadoRepo<AvisoEnBandeja>> {
    const e = this.estadoLectura()
    const r = operacion.reenviarAvisoEn(e, solicitudId, actor, this.ahora())
    if (!r.ok) return r
    const nuevo = this.conAvisos({ ...e, bitacora: [...e.bitacora, this.evento(r.evento)] }, [r.aviso])
    this.guardar(nuevo)
    return { ok: true, valor: nuevo.avisos!.at(-1)! }
  }

  async obtenerServicioParaProveedor(solicitudId: string, proveedorId: string): Promise<Solicitud | null> {
    const s = await this.obtenerSolicitud(solicitudId)
    if (!s || s.proveedorId !== proveedorId) return null
    return s
  }
}
