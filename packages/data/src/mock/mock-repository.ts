import {
  FIXO_CONFIG,
  accionSchema,
  aplicar,
  contrasenaCoincide,
  crearCuentaSchema,
  crearSolicitud,
  diferencias,
  hashContrasena,
  hoyEnGuatemala,
  iniciarSesionSchema,
  normalizarTelefono,
  PIN_DEMO_EQUIPO,
  hogarSchema,
  nuevoHogarSchema,
  nuevaPostulacionSchema,
  nuevaSolicitudConCatalogo,
  moverPostulacion as moverPostulacionDominio,
  pendientesDeVencer,
  proveedorDesdePostulacion,
  referenciaPostulacion,
  aleatorioReferencia,
  requiereBitacoraDireccion,
  vistaHogar,
  iniciarSesionProveedorSchema,
  sinSecretos,
  type AccionInput,
  type CodigosLlegada,
  type VerificacionHogar,
  type VerificarHogarInput,
  type Actor,
  type Cliente,
  type CrearCuentaInput,
  type Hogar,
  type IniciarSesionClienteInput,
  type IniciarSesionProveedorInput,
  type Lector,
  type EtapaPostulacion,
  type NuevoHogarInput,
  type NuevaPostulacionInput,
  type Postulacion,
  type EventoBitacora,
  type EventoNuevo,
  type FixoConfig,
  type NuevaSolicitudInput,
  type Proveedor,
  type ServicioCatalogo,
  type Solicitud,
  type UsuarioInterno,
} from '@fixer/domain'
import type { ZodError } from 'zod'
import type {
  ErrorRepo,
  FiltroPostulaciones,
  FiltroSolicitudes,
  FixerRepository,
  ResultadoRepo,
} from '../repositorio'
import type { Almacen } from './almacen'
import {
  codigosDeLlegadaEn,
  conVerificacionAlGuardar,
  hogarDeSolicitudVerificado,
  verificacionHogarEn,
  verificarHogarEn,
} from './llegada'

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
  /** teléfono normalizado → código de 6 dígitos (demo proveedor). */
  codigosProveedor?: Record<string, string>
}

export interface OpcionesMock {
  almacen: Almacen
  semilla: () => EstadoDemo
  config?: FixoConfig
  /** ISO UTC; por defecto reloj real. */
  reloj?: () => string
  generarId?: () => string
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

  constructor(private readonly op: OpcionesMock) {
    this.config = op.config ?? FIXO_CONFIG
    this.reloj = op.reloj ?? (() => new Date().toISOString())
    this.generarId = op.generarId ?? (() => crypto.randomUUID())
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
    return this.aplicarVencimientosPerezosos(this.leerCrudo())
  }

  private leerCrudo(): EstadoDemo {
    const crudo = this.op.almacen.leer()
    if (crudo) {
      try {
        const e = JSON.parse(crudo) as EstadoDemo
        if (e.version === 1) return e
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
      p.data,
      { id: this.generarId(), codigo: `FX-${String(contador).padStart(4, '0')}`, token: tokenSeguro() },
      { actor, ahora: this.ahora(), clienteId: actor.id, hogarSnapshot },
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
    this.guardar({
      ...e,
      solicitudes: e.solicitudes.map((x) => (x.id === id ? r.valor.solicitud : x)),
      bitacora: [...e.bitacora, this.evento(r.valor.evento)],
    })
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
  async guardarUsuario(u: UsuarioInterno, actor: Actor) {
    return this.guardarEntidad('usuarios', 'usuario', u, actor)
  }
  async listarServicios() {
    return this.leer().servicios
  }
  async guardarServicio(s: ServicioCatalogo, actor: Actor) {
    return this.guardarEntidad('servicios', 'servicio', s, actor)
  }

  async bitacora(filtro: { entidadId?: string } = {}) {
    return this.leer()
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
    if (actor.tipo !== 'admin' && actor.tipo !== 'cliente') {
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'No puedes guardar esta casa.' } }
    }
    const e = this.leer()
    const cliente = (e.clientes ?? []).find((c) => c.id === val.data.clienteId)
    if (!cliente) {
      return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos al cliente.' } }
    }
    const lista = e.hogares ?? []
    const previo = lista.find((x) => x.id === val.data.id) ?? null
    if (actor.tipo === 'cliente' && val.data.clienteId !== actor.id) {
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo puedes editar tus casas.' } }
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
          antes,
          despues,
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

  async crearCuentaCliente(
    input: CrearCuentaInput & { primerHogar: NuevoHogarInput },
  ): Promise<ResultadoRepo<Cliente>> {
    const p = crearCuentaSchema.safeParse(input)
    const hogarP = nuevoHogarSchema.safeParse(input.primerHogar)
    if (!p.success || !hogarP.success) {
      return {
        ok: false,
        error: {
          codigo: 'DATOS_INVALIDOS',
          mensaje: 'Revisa los datos',
          campos: {
            ...(!p.success ? camposDeError(p.error) : {}),
            ...(!hogarP.success ? camposDeError(hogarP.error) : {}),
          },
        },
      }
    }
    const e = this.leer()
    const clientes = e.clientes ?? []
    if (clientes.some((c) => c.telefono === p.data.telefono)) {
      return {
        ok: false,
        error: {
          codigo: 'DATOS_INVALIDOS',
          mensaje: 'Este teléfono ya tiene cuenta.',
          campos: { telefono: 'Ya existe una cuenta con este teléfono.' },
        },
      }
    }
    const contrasenaHash = await hashContrasena(p.data.contrasena)
    const ahora = this.ahora()
    const clienteId = this.generarId()
    const nuevo: Cliente = {
      id: clienteId,
      nombre: p.data.nombre,
      telefono: p.data.telefono,
      correo: p.data.correo,
      contrasenaHash,
    }
    const hogar: Hogar = {
      ...hogarP.data,
      id: this.generarId(),
      clienteId,
      archivada: false,
      creadaEn: ahora,
      actualizadaEn: ahora,
    }
    this.guardar({
      ...e,
      clientes: [...clientes, nuevo],
      hogares: [...(e.hogares ?? []), hogar],
      bitacora: [
        ...e.bitacora,
        this.evento({
          en: ahora,
          actor: { tipo: 'cliente', id: clienteId, nombre: nuevo.nombre },
          accion: 'crear',
          entidad: 'hogar',
          entidadId: hogar.id,
          antes: null,
          despues: { alias: hogar.alias },
        }),
      ],
    })
    return { ok: true, valor: nuevo }
  }

  async iniciarSesionCliente(input: IniciarSesionClienteInput): Promise<ResultadoRepo<Cliente>> {
    const p = iniciarSesionSchema.safeParse(input)
    if (!p.success) {
      return {
        ok: false,
        error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa los datos', campos: camposDeError(p.error) },
      }
    }
    const clientes = this.leer().clientes ?? []
    const cliente =
      (p.data.telefono && clientes.find((c) => c.telefono === p.data.telefono)) ||
      (p.data.correo && clientes.find((c) => c.correo?.toLowerCase() === p.data.correo)) ||
      null
    if (!cliente) {
      return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos una cuenta con esos datos.' } }
    }
    const ok = await contrasenaCoincide(p.data.contrasena, cliente.contrasenaHash)
    if (!ok) {
      return {
        ok: false,
        error: {
          codigo: 'DATOS_INVALIDOS',
          mensaje: 'Contraseña incorrecta.',
          campos: { contrasena: 'Contraseña incorrecta.' },
        },
      }
    }
    return { ok: true, valor: cliente }
  }

  async pedirCodigoProveedor(telefono: string): Promise<{ ok: true } | { ok: false; error: ErrorRepo }> {
    const tel = normalizarTelefono(telefono)
    const proveedor = this.leer().proveedores.find((p) => p.telefono === tel && p.activo)
    if (!proveedor) {
      return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos ese teléfono.' } }
    }
    const codigo = String(Math.floor(100_000 + Math.random() * 900_000))
    const e = this.leer()
    this.guardar({
      ...e,
      codigosProveedor: { ...(e.codigosProveedor ?? {}), [tel]: codigo },
    })
    const mockPublico = (globalThis as { process?: { env?: Record<string, string> } }).process?.env
      ?.NEXT_PUBLIC_FIXER_MOCK
    if (mockPublico === '1') {
      ;(globalThis as { __FIXER_CODIGO_PROVEEDOR?: string }).__FIXER_CODIGO_PROVEEDOR = codigo
    }
    return { ok: true }
  }

  async iniciarSesionProveedor(input: IniciarSesionProveedorInput): Promise<ResultadoRepo<Proveedor>> {
    const p = iniciarSesionProveedorSchema.safeParse(input)
    if (!p.success) {
      return {
        ok: false,
        error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa los datos', campos: camposDeError(p.error) },
      }
    }
    const e = this.leer()
    const esperado = (e.codigosProveedor ?? {})[p.data.telefono]
    if (!esperado || esperado !== p.data.codigo) {
      return {
        ok: false,
        error: {
          codigo: 'DATOS_INVALIDOS',
          mensaje: 'Código incorrecto o vencido.',
          campos: { codigo: 'Código incorrecto.' },
        },
      }
    }
    const proveedor = e.proveedores.find((x) => x.telefono === p.data.telefono && x.activo)
    if (!proveedor) {
      return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos al proveedor.' } }
    }
    return { ok: true, valor: proveedor }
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

  async obtenerServicioParaProveedor(solicitudId: string, proveedorId: string): Promise<Solicitud | null> {
    const s = await this.obtenerSolicitud(solicitudId)
    if (!s || s.proveedorId !== proveedorId) return null
    return s
  }

  async iniciarSesionEquipo(usuarioId: string, pin: string): Promise<ResultadoRepo<UsuarioInterno>> {
    if (pin.trim() !== PIN_DEMO_EQUIPO) {
      return {
        ok: false,
        error: {
          codigo: 'DATOS_INVALIDOS',
          mensaje: 'PIN incorrecto.',
          campos: { pin: 'PIN incorrecto.' },
        },
      }
    }
    const usuario = this.leer().usuarios.find((u) => u.id === usuarioId && u.activo)
    if (!usuario) {
      return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos a esa persona del equipo.' } }
    }
    return { ok: true, valor: usuario }
  }
}
