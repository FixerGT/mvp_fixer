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
  nuevaSolicitudSchema,
  PIN_DEMO_EQUIPO,
  propiedadSchema,
  nuevaPostulacionSchema,
  moverPostulacion as moverPostulacionDominio,
  proveedorDesdePostulacion,
  referenciaPostulacion,
  aleatorioReferencia,
  type AccionInput,
  type Actor,
  type Cliente,
  type CrearCuentaInput,
  type IniciarSesionClienteInput,
  type EtapaPostulacion,
  type NuevaPostulacionInput,
  type Postulacion,
  type Propiedad,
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
import type { FiltroPostulaciones, FiltroSolicitudes, FixerRepository, ResultadoRepo } from '../repositorio'
import type { Almacen } from './almacen'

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
  /** Clientes y sus propiedades (frente "hogar"). */
  clientes?: Cliente[]
  propiedades?: Propiedad[]
}

export interface OpcionesMock {
  almacen: Almacen
  semilla: () => EstadoDemo
  config?: FixoConfig
  reloj?: () => Date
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
  private readonly reloj: () => Date
  private readonly generarId: () => string

  constructor(private readonly op: OpcionesMock) {
    this.config = op.config ?? FIXO_CONFIG
    this.reloj = op.reloj ?? (() => new Date())
    this.generarId = op.generarId ?? (() => crypto.randomUUID())
    op.almacen.escuchar?.(() => this.avisar())
  }

  // ---------- estado ----------

  private leer(): EstadoDemo {
    const crudo = this.op.almacen.leer()
    if (crudo) {
      try {
        const e = JSON.parse(crudo) as EstadoDemo
        if (e.version === 1 && (!e.semillaFecha || e.semillaFecha === hoyEnGuatemala(this.reloj()))) return e
      } catch {
        /* estado dañado: se regenera */
      }
    }
    const s = this.op.semilla()
    this.op.almacen.escribir(JSON.stringify(s))
    return s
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
    return this.reloj().toISOString()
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

  async crearSolicitud(input: NuevaSolicitudInput): Promise<ResultadoRepo<Solicitud>> {
    const p = nuevaSolicitudSchema.safeParse(input)
    if (!p.success)
      return {
        ok: false,
        error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa los datos', campos: camposDeError(p.error) },
      }
    const e = this.leer()
    const previa = e.idempotencia[p.data.idempotencyKey]
    if (previa) {
      const s = e.solicitudes.find((x) => x.id === previa)
      if (s) return { ok: true, valor: s }
    }
    const contador = e.contador + 1
    const { solicitud, evento } = crearSolicitud(
      p.data,
      { id: this.generarId(), codigo: `FX-${String(contador).padStart(4, '0')}`, token: tokenSeguro() },
      { actor: CLIENTE_WEB, ahora: this.ahora() },
    )
    this.guardar({
      ...e,
      contador,
      solicitudes: [...e.solicitudes, solicitud],
      bitacora: [...e.bitacora, this.evento(evento)],
      idempotencia: { ...e.idempotencia, [p.data.idempotencyKey]: solicitud.id },
    })
    return { ok: true, valor: solicitud }
  }

  async obtenerSolicitud(id: string) {
    return this.leer().solicitudes.find((s) => s.id === id) ?? null
  }

  async obtenerPorToken(token: string) {
    return this.leer().solicitudes.find((s) => s.token === token) ?? null
  }

  async listarSolicitudes(filtro: FiltroSolicitudes = {}) {
    const texto = filtro.texto?.trim().toLowerCase()
    return this.leer()
      .solicitudes.filter((s) => !filtro.estados?.length || filtro.estados.includes(s.estado))
      .filter(
        (s) =>
          !texto ||
          [s.codigo, s.cliente.nombre, s.cliente.telefono, s.direccion, s.municipioId]
            .join(' ')
            .toLowerCase()
            .includes(texto),
      )
      .sort((a, b) => a.creadaEn.localeCompare(b.creadaEn))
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
    const r = aplicar(s, p.data, {
      actor,
      ahora: this.ahora(),
      config: this.config,
      solicitudes: e.solicitudes,
      proveedores: e.proveedores,
    })
    if (!r.ok) return r
    this.guardar({
      ...e,
      solicitudes: e.solicitudes.map((x) => (x.id === id ? r.valor.solicitud : x)),
      bitacora: [...e.bitacora, this.evento(r.valor.evento)],
    })
    return { ok: true, valor: r.valor.solicitud }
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
    const hoy = hoyEnGuatemala(this.reloj())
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
      proveedorCreado = proveedorDesdePostulacion(nueva, proveedorId)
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

  async listarClientes(): Promise<Cliente[]> {
    return this.leer().clientes ?? []
  }
  async obtenerCliente(id: string): Promise<Cliente | null> {
    return (this.leer().clientes ?? []).find((c) => c.id === id) ?? null
  }
  async listarPropiedades(clienteId: string): Promise<Propiedad[]> {
    return (this.leer().propiedades ?? []).filter((p) => p.clienteId === clienteId)
  }
  async guardarPropiedad(p: Propiedad, actor: Actor): Promise<ResultadoRepo<Propiedad>> {
    const val = propiedadSchema.safeParse(p)
    if (!val.success) {
      return {
        ok: false,
        error: {
          codigo: 'DATOS_INVALIDOS',
          mensaje: 'Revisa los datos de la propiedad',
          campos: camposDeError(val.error),
        },
      }
    }
    if (actor.tipo !== 'admin' && actor.tipo !== 'cliente') {
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'No puedes guardar esta propiedad.' } }
    }
  const e = this.leer()
    const cliente = (e.clientes ?? []).find((c) => c.id === val.data.clienteId)
    if (!cliente) {
      return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos al cliente.' } }
    }
    const lista = e.propiedades ?? []
    const previo = lista.find((x) => x.id === val.data.id) ?? null
    if (actor.tipo === 'cliente' && val.data.clienteId !== actor.id) {
      return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo puedes editar tus propiedades.' } }
    }
    const ahora = this.ahora()
    const nueva: Propiedad = {
      ...val.data,
      actualizadaEn: ahora,
      creadaEn: previo?.creadaEn ?? ahora,
    }
    const { antes, despues } = previo
      ? diferencias(previo, nueva)
      : { antes: null, despues: { ...nueva } as Record<string, unknown> }
    if (previo && !despues) return { ok: true, valor: previo }
    const actualizada = previo
      ? lista.map((x) => (x.id === nueva.id ? nueva : x))
      : [...lista, nueva]
    this.guardar({
      ...e,
      propiedades: actualizada,
      bitacora: [
        ...e.bitacora,
        this.evento({
          en: ahora,
          actor,
          accion: previo ? 'editar' : 'crear',
          entidad: 'propiedad',
          entidadId: nueva.id,
          antes,
          despues,
        }),
      ],
    })
    return { ok: true, valor: nueva }
  }

  async listarSolicitudesDeCliente(clienteId: string): Promise<Solicitud[]> {
    const cliente = (this.leer().clientes ?? []).find((c) => c.id === clienteId)
    if (!cliente) return []
    return this.leer()
      .solicitudes.filter((s) => s.cliente.telefono === cliente.telefono)
      .slice()
      .sort((a, b) => b.creadaEn.localeCompare(a.creadaEn))
  }

  async crearCuentaCliente(input: CrearCuentaInput): Promise<ResultadoRepo<Cliente>> {
    const p = crearCuentaSchema.safeParse(input)
    if (!p.success) {
      return {
        ok: false,
        error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa los datos', campos: camposDeError(p.error) },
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
    const nuevo: Cliente = {
      id: this.generarId(),
      nombre: p.data.nombre,
      telefono: p.data.telefono,
      correo: p.data.correo,
      contrasenaHash,
    }
    this.guardar({ ...e, clientes: [...clientes, nuevo] })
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
