import {
  FIXO_CONFIG,
  REGLAS_ACCESO,
  accionSchema,
  aplicar,
  contenidoQrLlegada,
  crearSolicitud,
  diferencias,
  direccionSchema,
  hoyEnGuatemala,
  nombreClienteSchema,
  nuevaSolicitudSchema,
  sinSecretos,
  solicitarCodigoSchema,
  verificarCodigoSchema,
  vistaParaPersonal,
  type AccionInput,
  type Actor,
  type Cliente,
  type CodigoAcceso,
  type Direccion,
  type DireccionInput,
  type EventoBitacora,
  type EventoNuevo,
  type FixoConfig,
  type NuevaSolicitudInput,
  type Proveedor,
  type ServicioCatalogo,
  type ServicioParaPersonal,
  type Sesion,
  type Solicitud,
  type UsuarioInterno,
} from '@fixer/domain'
import type { ZodError } from 'zod'
import type { ErrorRepo, FiltroSolicitudes, FixerRepository, ResultadoRepo } from '../repositorio'
import type { Almacen } from './almacen'

export interface EstadoDemo {
  version: 2
  contador: number
  solicitudes: Solicitud[]
  proveedores: Proveedor[]
  usuarios: UsuarioInterno[]
  servicios: ServicioCatalogo[]
  clientes: Cliente[]
  /** En la fase 2 se guarda solo el hash del código, nunca el código. */
  codigos: CodigoAcceso[]
  sesiones: Sesion[]
  /** Solo se agregan eventos; nunca se editan ni se borran. */
  bitacora: EventoBitacora[]
  /** idempotencyKey → id de la solicitud creada. */
  idempotencia: Record<string, string>
}

export interface OpcionesMock {
  almacen: Almacen
  semilla: () => EstadoDemo
  config?: FixoConfig
  reloj?: () => Date
  generarId?: () => string
  /** Código de acceso. Se inyecta en pruebas. */
  generarCodigoAcceso?: () => string
}

const CLIENTE_WEB: Actor = { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' }
const MINUTO = 60_000

export function tokenSeguro(bytes = 18): string {
  const b = new Uint8Array(bytes)
  crypto.getRandomValues(b)
  return btoa(String.fromCharCode(...b))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function codigoAleatorio(digitos: number): string {
  const n = new Uint32Array(1)
  crypto.getRandomValues(n)
  return String(n[0]! % 10 ** digitos).padStart(digitos, '0')
}

function camposDeError(e: ZodError): Record<string, string> {
  const campos: Record<string, string> = {}
  for (const i of e.issues) {
    const k = i.path.join('.') || '_'
    campos[k] ??= i.message
  }
  return campos
}

const error = <T>(e: ErrorRepo): ResultadoRepo<T> => ({ ok: false, error: e })
const invalidos = <T>(e: ZodError): ResultadoRepo<T> =>
  error({ codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa los datos', campos: camposDeError(e) })
const sinSesion = <T>(): ResultadoRepo<T> =>
  error({ codigo: 'SESION_INVALIDA', mensaje: 'Tu sesión venció. Vuelve a entrar con tu teléfono.' })

function actorCliente(c: Pick<Cliente, 'id' | 'nombre'>): Actor {
  return { tipo: 'cliente', id: c.id, nombre: c.nombre || 'Cliente' }
}

/** ¿Cambió el lugar? Si cambia, la verificación anterior ya no vale. */
function mismoLugar(a: Direccion, b: Omit<Direccion, 'id' | 'creadaEn' | 'activa' | 'verificacion'>) {
  return a.municipioId === b.municipioId && a.zona === b.zona && a.direccion === b.direccion
}

/** Implementación de demo: todo en el navegador, con las mismas reglas del dominio. */
export class MockRepository implements FixerRepository {
  private escuchas = new Set<() => void>()
  private readonly config: FixoConfig
  private readonly reloj: () => Date
  private readonly generarId: () => string
  private readonly generarCodigoAcceso: () => string

  constructor(private readonly op: OpcionesMock) {
    this.config = op.config ?? FIXO_CONFIG
    this.reloj = op.reloj ?? (() => new Date())
    this.generarId = op.generarId ?? (() => crypto.randomUUID())
    this.generarCodigoAcceso = op.generarCodigoAcceso ?? (() => codigoAleatorio(REGLAS_ACCESO.digitosCodigo))
    op.almacen.escuchar?.(() => this.avisar())
  }

  // ---------- estado ----------

  private leer(): EstadoDemo {
    const crudo = this.op.almacen.leer()
    if (crudo) {
      try {
        const e = JSON.parse(crudo) as EstadoDemo
        if (e.version === 2) return e
      } catch {
        /* estado dañado o de otra versión: se regenera */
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

  // ---------- acceso del cliente ----------

  async solicitarCodigo(telefono: string): Promise<ResultadoRepo<{ expiraEn: string; codigoDemo?: string }>> {
    const p = solicitarCodigoSchema.safeParse({ telefono })
    if (!p.success) return invalidos(p.error)
    const e = this.leer()
    const ahora = this.reloj().getTime()
    const tel = p.data.telefono
    const recientes = e.codigos.filter(
      (c) => c.telefono === tel && ahora - new Date(c.creadoEn).getTime() < 60 * MINUTO,
    )
    if (recientes.length >= REGLAS_ACCESO.codigosPorHora)
      return error({
        codigo: 'DEMASIADOS_CODIGOS',
        mensaje: 'Pediste varios códigos seguidos. Espera un rato y vuelve a intentarlo.',
      })
    const codigo = this.generarCodigoAcceso()
    const expiraEn = new Date(ahora + REGLAS_ACCESO.minutosValidezCodigo * MINUTO).toISOString()
    // Los códigos anteriores de ese teléfono dejan de servir.
    const codigos = e.codigos
      .filter((c) => ahora - new Date(c.creadoEn).getTime() < 60 * MINUTO)
      .map((c) => (c.telefono === tel ? { ...c, usado: true } : c))
    codigos.push({ telefono: tel, codigo, creadoEn: this.ahora(), expiraEn, intentos: 0, usado: false })
    this.guardar({ ...e, codigos })
    return { ok: true, valor: { expiraEn, codigoDemo: codigo } }
  }

  async verificarCodigo(
    telefono: string,
    codigo: string,
  ): Promise<ResultadoRepo<{ sesion: Sesion; cliente: Cliente; nuevo: boolean }>> {
    const p = verificarCodigoSchema.safeParse({ telefono, codigo })
    if (!p.success) return invalidos(p.error)
    const e = this.leer()
    const ahora = this.ahora()
    const vigente = e.codigos
      .filter((c) => c.telefono === p.data.telefono && !c.usado && c.expiraEn > ahora)
      .at(-1)
    if (!vigente) return error({ codigo: 'CODIGO_INVALIDO', mensaje: 'El código venció. Pide uno nuevo.' })

    if (vigente.codigo !== p.data.codigo) {
      const intentos = vigente.intentos + 1
      const agotado = intentos >= REGLAS_ACCESO.intentosMaximosCodigo
      this.guardar({
        ...e,
        codigos: e.codigos.map((c) => (c === vigente ? { ...c, intentos, usado: agotado } : c)),
      })
      return error({
        codigo: 'CODIGO_INVALIDO',
        mensaje: agotado
          ? 'Demasiados intentos. Pide un código nuevo.'
          : 'El código no coincide. Revisa el mensaje e inténtalo otra vez.',
      })
    }

    let cliente = e.clientes.find((c) => c.telefono === p.data.telefono)
    const nuevo = !cliente
    if (!cliente) cliente = { id: this.generarId(), nombre: '', telefono: p.data.telefono, creadoEn: ahora, direcciones: [] }
    const sesion: Sesion = {
      token: tokenSeguro(24),
      clienteId: cliente.id,
      creadaEn: ahora,
      expiraEn: new Date(this.reloj().getTime() + REGLAS_ACCESO.diasSesion * 24 * 60 * MINUTO).toISOString(),
    }
    const bitacora = [...e.bitacora]
    if (nuevo)
      bitacora.push(
        this.evento({
          en: ahora,
          actor: actorCliente(cliente),
          accion: 'crear_cuenta',
          entidad: 'cliente',
          entidadId: cliente.id,
          antes: null,
          despues: { telefono: cliente.telefono },
        }),
      )
    this.guardar({
      ...e,
      clientes: nuevo ? [...e.clientes, cliente] : e.clientes,
      codigos: e.codigos.map((c) => (c === vigente ? { ...c, usado: true } : c)),
      sesiones: [...e.sesiones.filter((s) => s.expiraEn > ahora), sesion],
      bitacora,
    })
    return { ok: true, valor: { sesion, cliente, nuevo } }
  }

  /** Cliente de la sesión, dentro de un estado ya leído. */
  private clienteDe(e: EstadoDemo, token: string): Cliente | null {
    const s = e.sesiones.find((x) => x.token === token && x.expiraEn > this.ahora())
    return (s && e.clientes.find((c) => c.id === s.clienteId)) ?? null
  }

  async clienteDeSesion(token: string) {
    const c = this.clienteDe(this.leer(), token)
    return c ? { ...c, direcciones: c.direcciones.filter((d) => d.activa) } : null
  }

  async cerrarSesion(token: string) {
    const e = this.leer()
    this.guardar({ ...e, sesiones: e.sesiones.filter((s) => s.token !== token) })
  }

  /** Reemplaza un cliente y registra el cambio en la bitácora. */
  private guardarCliente(e: EstadoDemo, previo: Cliente, nuevo: Cliente, actor: Actor, accion: string) {
    const { antes, despues } = diferencias(previo, nuevo)
    this.guardar({
      ...e,
      clientes: e.clientes.map((c) => (c.id === nuevo.id ? nuevo : c)),
      bitacora: [
        ...e.bitacora,
        this.evento({ en: this.ahora(), actor, accion, entidad: 'cliente', entidadId: nuevo.id, antes, despues }),
      ],
    })
  }

  async actualizarNombre(token: string, nombre: string): Promise<ResultadoRepo<Cliente>> {
    const e = this.leer()
    const c = this.clienteDe(e, token)
    if (!c) return sinSesion()
    const p = nombreClienteSchema.safeParse(nombre)
    if (!p.success) return invalidos(p.error)
    const nuevo = { ...c, nombre: p.data }
    this.guardarCliente(e, c, nuevo, actorCliente(nuevo), 'editar_nombre')
    return { ok: true, valor: nuevo }
  }

  async guardarDireccion(token: string, input: DireccionInput): Promise<ResultadoRepo<Direccion>> {
    const e = this.leer()
    const c = this.clienteDe(e, token)
    if (!c) return sinSesion()
    const p = direccionSchema.safeParse(input)
    if (!p.success) return invalidos(p.error)
    const { id, ...datos } = p.data
    const previa = id ? c.direcciones.find((d) => d.id === id && d.activa) : undefined
    if (id && !previa) return error({ codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos esa dirección.' })
    const direccion: Direccion = previa
      ? { ...previa, ...datos, verificacion: mismoLugar(previa, datos) ? previa.verificacion : null }
      : { id: this.generarId(), ...datos, verificacion: null, creadaEn: this.ahora(), activa: true }
    const nuevo: Cliente = {
      ...c,
      direcciones: previa
        ? c.direcciones.map((d) => (d.id === direccion.id ? direccion : d))
        : [...c.direcciones, direccion],
    }
    this.guardarCliente(e, c, nuevo, actorCliente(c), previa ? 'editar_direccion' : 'agregar_direccion')
    return { ok: true, valor: direccion }
  }

  async quitarDireccion(token: string, direccionId: string): Promise<ResultadoRepo<null>> {
    const e = this.leer()
    const c = this.clienteDe(e, token)
    if (!c) return sinSesion()
    if (!c.direcciones.some((d) => d.id === direccionId && d.activa))
      return error({ codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos esa dirección.' })
    const nuevo: Cliente = {
      ...c,
      direcciones: c.direcciones.map((d) => (d.id === direccionId ? { ...d, activa: false } : d)),
    }
    this.guardarCliente(e, c, nuevo, actorCliente(c), 'quitar_direccion')
    return { ok: true, valor: null }
  }

  async misSolicitudes(token: string) {
    const e = this.leer()
    const c = this.clienteDe(e, token)
    if (!c) return []
    return e.solicitudes
      .filter((s) => s.clienteId === c.id)
      .sort((a, b) => b.creadaEn.localeCompare(a.creadaEn))
      .map(sinSecretos)
  }

  // ---------- solicitudes ----------

  async crearSolicitud(input: NuevaSolicitudInput, sesion?: string): Promise<ResultadoRepo<Solicitud>> {
    const e = this.leer()
    let datosEntrada: NuevaSolicitudInput = { ...input, clienteId: null, direccionId: null }
    let actor = CLIENTE_WEB
    let direccion: Direccion | undefined
    if (sesion) {
      const c = this.clienteDe(e, sesion)
      if (!c) return sinSesion()
      actor = actorCliente(c)
      direccion = input.direccionId
        ? c.direcciones.find((d) => d.id === input.direccionId && d.activa)
        : undefined
      if (input.direccionId && !direccion)
        return error({ codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos esa dirección.' })
      datosEntrada = {
        ...input,
        clienteId: c.id,
        direccionId: direccion?.id ?? null,
        // El teléfono es el de la cuenta, ya verificado con el código.
        cliente: { nombre: input.cliente.nombre, telefono: c.telefono },
        ...(direccion && {
          municipioId: direccion.municipioId,
          zona: direccion.zona,
          direccion: direccion.direccion,
          referencias: direccion.referencias,
          inmueble: direccion.inmueble,
        }),
      }
    }
    const p = nuevaSolicitudSchema.safeParse(datosEntrada)
    if (!p.success) return invalidos(p.error)
    const previa = e.idempotencia[p.data.idempotencyKey]
    if (previa) {
      const s = e.solicitudes.find((x) => x.id === previa)
      if (s) return { ok: true, valor: sinSecretos(s) }
    }
    const contador = e.contador + 1
    const { solicitud, evento } = crearSolicitud(
      p.data,
      { id: this.generarId(), codigo: `FX-${String(contador).padStart(4, '0')}`, token: tokenSeguro() },
      { actor, ahora: this.ahora() },
      { direccionVerificada: direccion?.verificacion ?? null },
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
    const s = this.leer().solicitudes.find((x) => x.id === id)
    return s ? sinSecretos(s) : null
  }

  async obtenerPorToken(token: string) {
    const s = this.leer().solicitudes.find((x) => x.token === token)
    return s ? sinSecretos(s) : null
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
      .map(sinSecretos)
  }

  /** Aplica una acción y guarda el resultado. También guarda los rechazos que deben quedar registrados. */
  private aplicarYGuardar(id: string, accionInput: AccionInput, actor: Actor): ResultadoRepo<Solicitud> {
    const p = accionSchema.safeParse(accionInput)
    if (!p.success) return invalidos(p.error)
    const e = this.leer()
    const s = e.solicitudes.find((x) => x.id === id)
    if (!s) return error({ codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la solicitud.' })
    const r = aplicar(s, p.data, {
      actor,
      ahora: this.ahora(),
      config: this.config,
      solicitudes: e.solicitudes,
      proveedores: e.proveedores,
    })
    if (!r.ok) {
      const { persistir, ...err } = r.error
      if (persistir) {
        this.guardar({
          ...e,
          solicitudes: e.solicitudes.map((x) => (x.id === id ? persistir.solicitud : x)),
          bitacora: [...e.bitacora, this.evento(persistir.evento)],
        })
      }
      return error(err)
    }
    const n = r.valor.solicitud
    let clientes = e.clientes
    // Una dirección verificada en una solicitud queda verificada en la cuenta del cliente.
    if (p.data.tipo === 'verificar_direccion' && n.clienteId && n.direccionId && n.direccionVerificada) {
      clientes = e.clientes.map((c) =>
        c.id !== n.clienteId
          ? c
          : {
              ...c,
              direcciones: c.direcciones.map((d) =>
                d.id === n.direccionId && !d.verificacion ? { ...d, verificacion: n.direccionVerificada } : d,
              ),
            },
      )
    }
    this.guardar({
      ...e,
      clientes,
      solicitudes: e.solicitudes.map((x) => (x.id === id ? n : x)),
      bitacora: [...e.bitacora, this.evento(r.valor.evento)],
    })
    return { ok: true, valor: n }
  }

  async ejecutar(id: string, accion: AccionInput, actor: Actor): Promise<ResultadoRepo<Solicitud>> {
    const r = this.aplicarYGuardar(id, accion, actor)
    return r.ok ? { ok: true, valor: sinSecretos(r.valor) } : r
  }

  async ejecutarPorToken(token: string, accion: AccionInput): Promise<ResultadoRepo<Solicitud>> {
    const e = this.leer()
    const s = e.solicitudes.find((x) => x.token === token)
    if (!s) return error({ codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la solicitud.' })
    const c = s.clienteId ? e.clientes.find((x) => x.id === s.clienteId) : undefined
    const actor = c ? actorCliente(c) : { ...CLIENTE_WEB, nombre: s.cliente.nombre }
    return this.ejecutar(s.id, accion, actor)
  }

  async codigosDeLlegada(token: string) {
    const s = this.leer().solicitudes.find((x) => x.token === token)
    if (!s?.llegada || s.estado !== 'asignada' || s.llegada.bloqueada) return null
    if (s.fecha !== hoyEnGuatemala(this.reloj())) return null
    return { contenidoQr: contenidoQrLlegada(s)!, pin: s.llegada.pin }
  }

  // ---------- clientes (equipo) ----------

  async listarClientes() {
    return this.leer().clientes.slice().sort((a, b) => a.nombre.localeCompare(b.nombre))
  }

  async obtenerCliente(id: string) {
    return this.leer().clientes.find((c) => c.id === id) ?? null
  }

  // ---------- personal ----------

  async serviciosDePersonal(proveedorId: string): Promise<ServicioParaPersonal[]> {
    const hoy = hoyEnGuatemala(this.reloj())
    return this.leer()
      .solicitudes.filter(
        (s) =>
          s.proveedorId === proveedorId &&
          (s.estado === 'asignada' || s.estado === 'en_curso' || (s.estado === 'finalizada' && s.fecha === hoy)),
      )
      .sort((a, b) => (a.fecha + a.turno).localeCompare(b.fecha + b.turno))
      .map(vistaParaPersonal)
  }

  async ejecutarComoPersonal(
    id: string,
    accion: AccionInput,
    actor: Actor,
  ): Promise<ResultadoRepo<ServicioParaPersonal>> {
    if (actor.tipo !== 'personal') return error({ codigo: 'SIN_PERMISO', mensaje: 'Solo para el personal.' })
    const r = this.aplicarYGuardar(id, accion, actor)
    return r.ok ? { ok: true, valor: vistaParaPersonal(r.valor) } : r
  }

  // ---------- catálogos ----------

  private guardarEntidad<T extends { id: string }>(
    clave: 'proveedores' | 'usuarios' | 'servicios',
    entidad: 'proveedor' | 'usuario' | 'servicio',
    valor: T,
    actor: Actor,
  ): ResultadoRepo<T> {
    if (actor.tipo !== 'admin')
      return error({ codigo: 'SIN_PERMISO', mensaje: 'Solo un admin puede cambiar esto.' })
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
}
