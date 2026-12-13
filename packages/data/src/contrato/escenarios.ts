import {
  MASCARA_SECRETO,
  OPCIONES_DISPONIBILIDAD,
  OPCIONES_EXPERIENCIA,
  SERVICIOS_INICIALES,
  type Actor,
  type NuevoHogarInput,
  type Solicitud,
  type TipoCuenta,
} from '@fixer/domain'
import { PROVEEDORES_DEMO } from '../mock/semilla'
import type { FixerRepository, ResultadoRepo } from '../repositorio'

/**
 * Pruebas de contrato: el mismo escenario contra `MockRepository` y contra `HttpRepository`
 * (API en proceso con PGlite en memoria). Si pasan en los dos, se comportan igual en lo que
 * cubren. No importa vitest: recibe `describe`, `it` y `expect` de quien la corre, para que
 * cada paquete use su propia copia.
 *
 * Solo prueba caminos permitidos. Lo que el servidor niega por sesión o por identidad (y el
 * mock, que vive en un solo navegador, no) se prueba aparte en `apps/api`.
 */

/** Un «mundo» nuevo: semilla, reloj y código de acceso controlados por la prueba. */
export interface Mundo {
  /** Repositorio de un navegador nuevo, con su propia sesión. En el mock es siempre el mismo. */
  navegador(): FixerRepository
  cerrar(): Promise<void>
}

export interface Fabrica {
  crear(op: { reloj: () => string; codigoAcceso: string }): Promise<Mundo>
}

type Expect = (valor: unknown) => {
  toBe(v: unknown): void
  toEqual(v: unknown): void
  toBeNull(): void
  toBeTruthy(): void
  toMatch(v: RegExp): void
  toHaveLength(n: number): void
  toContain(v: unknown): void
  not: {
    toBe(v: unknown): void
    toBeNull(): void
    toContain(v: unknown): void
    toMatch(v: RegExp): void
  }
}

export interface Herramientas {
  describe: (nombre: string, fn: () => void) => void
  it: (nombre: string, fn: () => Promise<void>, timeout?: number) => void
  expect: Expect
  beforeEach: (fn: () => Promise<void>) => void
  afterEach: (fn: () => Promise<void>) => void
}

const CODIGO = '123456'
// Sábado 28 nov 2026, 9:00 en Guatemala. El servicio es el lunes 30.
const INICIO = '2026-11-28T15:00:00.000Z'
const DIA_SERVICIO = '2026-11-30'
const MANANA_DEL_SERVICIO = '2026-11-30T14:00:00.000Z'

const ANDREA = { telefono: '55550201', id: 'u-andrea' } // admin
const LUCIA = { telefono: '55550202', id: 'u-lucia' } // agente
const ROSA = { telefono: '55550101', id: 'p-rosa' } // atiende Mixco

/** JPEG real de 1×1 (la API revisa el tipo por el contenido). */
const JPEG_B64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDAREAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAUGB//EABQBAQAAAAAAAAAAAAAAAAAAAAD/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGfAP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEABj8Cf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8hf//Z'
const FOTO_JPEG = `data:image/jpeg;base64,${JPEG_B64}`
const blobJpeg = () =>
  new Blob([Uint8Array.from(atob(JPEG_B64), (c) => c.charCodeAt(0))], { type: 'image/jpeg' })

/** Ubicaciones de quien va en camino: a unos 200 m y a unos 2 km de la casa de prueba. */
const CERCA = { lat: 14.6331, lng: -90.6082, precisionM: 10 }
const LEJOS = { lat: 14.65, lng: -90.6062, precisionM: 15 }

const HOGAR_POR_TELEFONO = '3f2b8c1a-0d4e-4b6f-9a7c-1e2d3c4b5a69'

export const hogarDePrueba = (): NuevoHogarInput => ({
  alias: 'Casa',
  tipo: 'casa',
  habitaciones: 3,
  banos: 2,
  niveles: 1,
  mascotas: false,
  ubicacion: { municipioId: 'mixco', zona: 7 },
  privado: {
    direccion: '5a avenida 10-20, Las Charcas',
    referencias: 'Portón negro',
    acceso: { tipo: 'directo', instrucciones: '' },
    coordenadas: { lat: 14.6331, lng: -90.6062 },
    personasDeConfianza: [],
  },
})

export function pruebasDeContrato(nombre: string, fabrica: Fabrica, t: Herramientas) {
  const { describe, it, expect, beforeEach, afterEach } = t
  let ahora = INICIO
  let mundo: Mundo

  beforeEach(async () => {
    ahora = INICIO
    mundo = await fabrica.crear({ reloj: () => ahora, codigoAcceso: CODIGO })
  })
  afterEach(async () => {
    await mundo.cerrar()
  })

  /** Avanza el reloj solo si hace falta pedir otro código de la misma entrada. */
  function pasarEsperaDeCodigo() {
    ahora = new Date(new Date(ahora).getTime() + 31_000).toISOString()
  }

  async function pedirCodigo(r: ReturnType<Mundo['navegador']>, tipo: TipoCuenta, telefono: string) {
    let pedido = await r.solicitarCodigo({ tipo, telefono })
    if (!pedido.ok && pedido.error.codigo === 'DEMASIADOS_CODIGOS') {
      pasarEsperaDeCodigo()
      pedido = await r.solicitarCodigo({ tipo, telefono })
    }
    return pedido
  }

  async function entrar(tipo: TipoCuenta, telefono: string, rol?: Actor['tipo']) {
    const r = mundo.navegador()
    const pedido = await pedirCodigo(r, tipo, telefono)
    if (!pedido.ok) throw new Error(`no se pudo pedir el código: ${pedido.error.codigo}`)
    const v = await r.verificarCodigo({ tipo, telefono, codigo: CODIGO })
    if (!v.ok || v.valor.resultado !== 'sesion') throw new Error(`no entró: ${JSON.stringify(v)}`)
    if (tipo === 'postulante') throw new Error('La sesión de postulante no abre servicios.')
    const actor: Actor = {
      tipo: rol ?? (tipo === 'equipo' ? 'agente' : tipo),
      id: v.valor.cuenta.id,
      nombre: v.valor.cuenta.nombre,
    }
    return { r, actor }
  }

  async function nuevoCliente(telefono = '55551234', nombre = 'Ana Morales') {
    const r = mundo.navegador()
    const pedido = await pedirCodigo(r, 'cliente', telefono)
    if (!pedido.ok) throw new Error(pedido.error.codigo)
    const v = await r.verificarCodigo({ tipo: 'cliente', telefono, codigo: CODIGO })
    if (!v.ok || v.valor.resultado !== 'alta') throw new Error('se esperaba alta')
    const alta = await r.crearCuentaCliente({
      permisoAlta: v.valor.permisoAlta,
      nombre,
      primerHogar: hogarDePrueba(),
    })
    if (!alta.ok) throw new Error(alta.error.codigo)
    const actor: Actor = { tipo: 'cliente', id: alta.valor.cliente.id, nombre }
    const [hogar] = await r.listarHogares(actor.id)
    return {
      r,
      actor,
      cliente: alta.valor.cliente,
      hogar: hogar!,
      permisoAlta: v.valor.permisoAlta,
    }
  }

  const pedido = (
    hogarId: string,
    idempotencyKey = '0b9d2a52-3c1e-4f0a-8d7b-6e5f4a3b2c1d',
    fecha = DIA_SERVICIO,
  ) => ({
    idempotencyKey,
    hogarId,
    items: [{ servicioId: 'express', cantidad: 1 }],
    fecha,
    turno: 'manana' as const,
    metodoPago: 'tarjeta' as const,
    aceptaPrivacidad: true as const,
  })

  /** Espera un resultado correcto y devuelve su valor; si falla, la prueba falla con el código. */
  async function bueno<T>(r: Promise<ResultadoRepo<T>>): Promise<T> {
    const x = await r
    if (!x.ok) throw new Error(`${x.error.codigo}: ${x.error.mensaje}`)
    return x.valor
  }

  /** Cliente con solicitud asignada a Rosa: cotizada, aceptada, pagada y con la casa verificada. */
  async function solicitudAsignada(
    op: { telefono?: string; nombre?: string; fecha?: string; clave?: string } = {},
  ) {
    const cli = await nuevoCliente(op.telefono, op.nombre)
    const creada = await cli.r.crearSolicitud(pedido(cli.hogar.id, op.clave, op.fecha), cli.actor)
    if (!creada.ok) throw new Error(creada.error.codigo)
    const id = creada.valor.id
    const lucia = await entrar('equipo', LUCIA.telefono, 'agente')
    const pasos: [FixerRepository, Actor, Parameters<FixerRepository['ejecutar']>[1]][] = [
      [
        lucia.r,
        lucia.actor,
        { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Limpieza básica de 3 habitaciones' },
      ],
      [cli.r, cli.actor, { tipo: 'aceptar_cotizacion', version: 1 }],
      [
        cli.r,
        cli.actor,
        {
          tipo: 'subir_comprobante',
          archivo: { nombre: 'pago.jpg', tipoMime: 'image/jpeg', tamanoBytes: 2048 },
        },
      ],
      [lucia.r, lucia.actor, { tipo: 'verificar_comprobante' }],
    ]
    for (const [r, actor, accion] of pasos) {
      const x = await r.ejecutar(id, accion, actor)
      if (!x.ok) throw new Error(`${accion.tipo}: ${x.error.codigo}`)
    }
    const v = await lucia.r.verificarHogar(
      cli.hogar.id,
      { metodo: 'llamada', nota: 'Confirmó por teléfono' },
      lucia.actor,
    )
    if (!v.ok) throw new Error(v.error.codigo)
    const asignada = await lucia.r.ejecutar(
      id,
      { tipo: 'asignar', proveedorId: ROSA.id },
      lucia.actor,
    )
    if (!asignada.ok) throw new Error(asignada.error.codigo)
    return { cli, lucia, id, solicitud: asignada.valor }
  }

  describe(`contrato · ${nombre}`, () => {
    // ---------- acceso ----------

    it('pedir código responde igual exista o no la cuenta, y nunca sin teléfono válido', async () => {
      const r = mundo.navegador()
      const con = await r.solicitarCodigo({ tipo: 'proveedor', telefono: ROSA.telefono })
      const sin = await r.solicitarCodigo({ tipo: 'proveedor', telefono: '55557777' })
      expect(con.ok && sin.ok).toBe(true)
      if (!con.ok || !sin.ok) return
      expect(sin.valor.expiraEn).toBe(con.valor.expiraEn)
      expect(con.valor.expiraEn).toBe('2026-11-28T15:10:00.000Z')
      const malo = await r.solicitarCodigo({ tipo: 'cliente', telefono: '123' })
      expect(!malo.ok && malo.error.codigo).toBe('DATOS_INVALIDOS')
    })

    it('código válido abre una sesión de 30 días con la cuenta y el rol', async () => {
      const r = mundo.navegador()
      await r.solicitarCodigo({ tipo: 'equipo', telefono: ANDREA.telefono })
      const v = await r.verificarCodigo({
        tipo: 'equipo',
        telefono: ANDREA.telefono,
        codigo: CODIGO,
      })
      expect(v.ok).toBe(true)
      if (!v.ok || v.valor.resultado !== 'sesion') throw new Error('sin sesión')
      expect(v.valor.cuenta).toEqual({ id: ANDREA.id, nombre: 'Andrea Ramírez', rol: 'admin' })
      expect(v.valor.sesion.tipo).toBe('equipo')
      expect(v.valor.sesion.cuentaId).toBe(ANDREA.id)
      expect(v.valor.sesion.expiraEn).toBe('2026-12-28T15:00:00.000Z')
    })

    it('código incorrecto cuenta intentos y al quinto pide uno nuevo', async () => {
      const r = mundo.navegador()
      await r.solicitarCodigo({ tipo: 'proveedor', telefono: ROSA.telefono })
      const uno = await r.verificarCodigo({
        tipo: 'proveedor',
        telefono: ROSA.telefono,
        codigo: '000000',
      })
      expect(!uno.ok && uno.error.codigo).toBe('CODIGO_NO_COINCIDE')
      expect(!uno.ok && uno.error.mensaje).toMatch(/4 intentos/)
      for (let i = 0; i < 3; i++)
        await r.verificarCodigo({ tipo: 'proveedor', telefono: ROSA.telefono, codigo: '000000' })
      const quinto = await r.verificarCodigo({
        tipo: 'proveedor',
        telefono: ROSA.telefono,
        codigo: '000000',
      })
      expect(!quinto.ok && quinto.error.codigo).toBe('INTENTOS_AGOTADOS')
      const tarde = await r.verificarCodigo({
        tipo: 'proveedor',
        telefono: ROSA.telefono,
        codigo: CODIGO,
      })
      expect(!tarde.ok && tarde.error.codigo).toBe('CODIGO_VENCIDO')
    })

    it('el código vence a los 10 minutos y sirve una sola vez', async () => {
      const r = mundo.navegador()
      await r.solicitarCodigo({ tipo: 'proveedor', telefono: ROSA.telefono })
      ahora = '2026-11-28T15:10:00.000Z'
      const vencido = await r.verificarCodigo({
        tipo: 'proveedor',
        telefono: ROSA.telefono,
        codigo: CODIGO,
      })
      expect(!vencido.ok && vencido.error.codigo).toBe('CODIGO_VENCIDO')
      await r.solicitarCodigo({ tipo: 'proveedor', telefono: ROSA.telefono })
      const bien = await r.verificarCodigo({
        tipo: 'proveedor',
        telefono: ROSA.telefono,
        codigo: CODIGO,
      })
      expect(bien.ok).toBe(true)
      const otraVez = await r.verificarCodigo({
        tipo: 'proveedor',
        telefono: ROSA.telefono,
        codigo: CODIGO,
      })
      expect(!otraVez.ok && otraVez.error.codigo).toBe('CODIGO_VENCIDO')
    })

    it('espera entre códigos por entrada; cliente, proveedor y equipo no se mezclan', async () => {
      const r = mundo.navegador()
      expect((await r.solicitarCodigo({ tipo: 'cliente', telefono: '55551234' })).ok).toBe(true)
      expect((await r.solicitarCodigo({ tipo: 'proveedor', telefono: '55551234' })).ok).toBe(true)
      expect((await r.solicitarCodigo({ tipo: 'equipo', telefono: '55551234' })).ok).toBe(true)
      const repetido = await r.solicitarCodigo({ tipo: 'cliente', telefono: '55551234' })
      expect(!repetido.ok && repetido.error.codigo).toBe('DEMASIADOS_CODIGOS')
      ahora = '2026-11-28T15:00:31.000Z'
      expect((await r.solicitarCodigo({ tipo: 'cliente', telefono: '55551234' })).ok).toBe(true)
    })

    it('equipo o personal sin cuenta: SIN_CUENTA después de verificar el teléfono', async () => {
      const r = mundo.navegador()
      await r.solicitarCodigo({ tipo: 'equipo', telefono: '55558888' })
      const v = await r.verificarCodigo({ tipo: 'equipo', telefono: '55558888', codigo: CODIGO })
      expect(!v.ok && v.error.codigo).toBe('SIN_CUENTA')
    })

    it('cliente nuevo: alta con nombre y primera casa; el permiso sirve una vez', async () => {
      const { r, cliente, hogar, permisoAlta } = await nuevoCliente()
      expect(cliente.nombre).toBe('Ana Morales')
      expect(cliente.telefono).toBe('55551234')
      expect(hogar.alias).toBe('Casa')
      expect(hogar.privado.direccion).toBe('5a avenida 10-20, Las Charcas')
      expect(await r.obtenerCliente(cliente.id)).toEqual(cliente)
      const otra = await mundo
        .navegador()
        .crearCuentaCliente({ permisoAlta, nombre: 'Otra', primerHogar: hogarDePrueba() })
      expect(!otra.ok && otra.error.codigo).toBe('ALTA_VENCIDA')
    })

    it('alta con datos inválidos responde DATOS_INVALIDOS con los campos', async () => {
      const r = mundo.navegador()
      await r.solicitarCodigo({ tipo: 'cliente', telefono: '55551234' })
      const v = await r.verificarCodigo({ tipo: 'cliente', telefono: '55551234', codigo: CODIGO })
      if (!v.ok || v.valor.resultado !== 'alta') throw new Error('se esperaba alta')
      const alta = await r.crearCuentaCliente({
        permisoAlta: v.valor.permisoAlta,
        nombre: 'A',
        primerHogar: hogarDePrueba(),
      })
      expect(!alta.ok && alta.error.codigo).toBe('DATOS_INVALIDOS')
      expect(
        !alta.ok && alta.error.codigo === 'DATOS_INVALIDOS' && Object.keys(alta.error.campos),
      ).toContain('nombre')
    })

    it('cliente que ya existe entra directo a su sesión', async () => {
      await nuevoCliente()
      ahora = '2026-11-28T15:20:00.000Z'
      const { actor } = await entrar('cliente', '55551234')
      expect(actor.nombre).toBe('Ana Morales')
    })

    // ---------- catálogo ----------

    it('catálogo de servicios y personal de la semilla', async () => {
      const r = mundo.navegador()
      expect(await r.listarServicios()).toEqual(SERVICIOS_INICIALES)
      const { r: equipo } = await entrar('equipo', LUCIA.telefono)
      const personal = await equipo.listarProveedores()
      expect(personal.map((p) => p.id).sort()).toEqual(PROVEEDORES_DEMO.map((p) => p.id).sort())
      expect(personal.find((p) => p.id === ROSA.id)?.telefono).toBe(ROSA.telefono)
      const usuarios = await equipo.listarUsuarios()
      const ids = usuarios.map((u) => u.id)
      expect(ids).toContain(ANDREA.id)
      expect(ids).toContain(LUCIA.id)
    })

    it('solo un admin cambia el catálogo, y queda en la bitácora', async () => {
      const lucia = await entrar('equipo', LUCIA.telefono, 'agente')
      const [base] = await lucia.r.listarServicios()
      const cambio = { ...base!, descripcion: 'Barrer, trapear y baños.' }
      const negado = await lucia.r.guardarServicio(cambio, lucia.actor)
      expect(!negado.ok && negado.error.codigo).toBe('SIN_PERMISO')
      const andrea = await entrar('equipo', ANDREA.telefono, 'admin')
      const hecho = await andrea.r.guardarServicio(cambio, andrea.actor)
      expect(hecho.ok).toBe(true)
      expect((await andrea.r.listarServicios())[0]?.descripcion).toBe('Barrer, trapear y baños.')
      const [ev] = await andrea.r.bitacora({ entidadId: base!.id })
      expect(ev?.accion).toBe('editar')
      expect(ev?.despues).toEqual({ descripcion: 'Barrer, trapear y baños.' })
    })

    // ---------- solicitudes ----------

    it('el cliente pide una limpieza; reintentar con la misma clave no la duplica', async () => {
      const { r, actor, hogar } = await nuevoCliente()
      const a = await r.crearSolicitud(pedido(hogar.id), actor)
      const b = await r.crearSolicitud(pedido(hogar.id), actor)
      expect(a.ok && b.ok).toBe(true)
      if (!a.ok || !b.ok) return
      expect(b.valor.id).toBe(a.valor.id)
      expect(a.valor.codigo).toBe('FX-0001')
      expect(a.valor.estado).toBe('solicitada')
      expect(a.valor.hogarSnapshot).toEqual({
        tipo: 'casa',
        habitaciones: 3,
        banos: 2,
        niveles: 1,
        mascotas: false,
        municipioId: 'mixco',
        zona: 7,
      })
      ahora = '2026-11-28T15:05:00.000Z'
      const otra = await r.crearSolicitud(
        pedido(hogar.id, '1c9d2a52-3c1e-4f0a-8d7b-6e5f4a3b2c1d'),
        actor,
      )
      expect(otra.ok && otra.valor.codigo).toBe('FX-0002')
      const mias = await r.listarSolicitudesDeCliente(actor.id)
      expect(mias.map((s) => s.codigo)).toEqual(['FX-0002', 'FX-0001'])
      expect(await r.obtenerSolicitud(a.valor.id)).toEqual(a.valor)
      expect((await r.obtenerPorToken(a.valor.token))?.id).toBe(a.valor.id)
    })

    it('pedido inválido o en una casa que no existe', async () => {
      const { r, actor, hogar } = await nuevoCliente()
      const sinItems = await r.crearSolicitud({ ...pedido(hogar.id), items: [] }, actor)
      expect(!sinItems.ok && sinItems.error.codigo).toBe('DATOS_INVALIDOS')
      const ajena = await r.crearSolicitud(pedido('no-existe'), actor)
      expect(!ajena.ok && ajena.error.codigo).toBe('NO_ENCONTRADA')
    })

    it('el equipo ve la bandeja y busca por código, nombre o municipio', async () => {
      const { r, actor, hogar } = await nuevoCliente()
      await r.crearSolicitud(pedido(hogar.id), actor)
      const { r: equipo } = await entrar('equipo', LUCIA.telefono)
      expect((await equipo.listarSolicitudes()).map((s) => s.codigo)).toEqual(['FX-0001'])
      expect(await equipo.listarSolicitudes({ texto: 'ana mor' })).toHaveLength(1)
      expect(await equipo.listarSolicitudes({ texto: 'mixco' })).toHaveLength(1)
      expect(await equipo.listarSolicitudes({ texto: 'nadie' })).toHaveLength(0)
      expect(await equipo.listarSolicitudes({ estados: ['cotizada'] })).toHaveLength(0)
      expect(await equipo.listarSolicitudes({ estados: ['solicitada'] })).toHaveLength(1)
    })

    it('recorrido con aplicar(): cotizar, aceptar, pagar, verificar casa y asignar', async () => {
      const cli = await nuevoCliente()
      const creada = await cli.r.crearSolicitud(pedido(cli.hogar.id), cli.actor)
      if (!creada.ok) throw new Error('no creó')
      const id = creada.valor.id
      const lucia = await entrar('equipo', LUCIA.telefono, 'agente')

      const sinPermiso = await cli.r.ejecutar(
        id,
        { tipo: 'cotizar', montoCentavos: 100, detalle: 'Detalle' },
        cli.actor,
      )
      expect(!sinPermiso.ok && sinPermiso.error.codigo).toBe('SIN_PERMISO')
      const invalida = await lucia.r.ejecutar(
        id,
        { tipo: 'cotizar', montoCentavos: -1, detalle: 'x' },
        lucia.actor,
      )
      expect(!invalida.ok && invalida.error.codigo).toBe('DATOS_INVALIDOS')

      const cot = await lucia.r.ejecutar(
        id,
        { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Limpieza básica' },
        lucia.actor,
      )
      expect(cot.ok && cot.valor.estado).toBe('cotizada')
      const version = await cli.r.ejecutar(
        id,
        { tipo: 'aceptar_cotizacion', version: 9 },
        cli.actor,
      )
      expect(!version.ok && version.error.codigo).toBe('VERSION_NO_VIGENTE')
      const acepta = await cli.r.ejecutar(id, { tipo: 'aceptar_cotizacion', version: 1 }, cli.actor)
      expect(acepta.ok && acepta.valor.estado).toBe('confirmada')
      await cli.r.ejecutar(
        id,
        {
          tipo: 'subir_comprobante',
          archivo: { nombre: 'pago.jpg', tipoMime: 'image/jpeg', tamanoBytes: 2048 },
        },
        cli.actor,
      )
      await lucia.r.ejecutar(id, { tipo: 'verificar_comprobante' }, lucia.actor)

      const sinCasa = await lucia.r.ejecutar(
        id,
        { tipo: 'asignar', proveedorId: ROSA.id },
        lucia.actor,
      )
      expect(!sinCasa.ok && sinCasa.error.codigo).toBe('HOGAR_SIN_VERIFICAR')
      const verif = await lucia.r.verificarHogar(
        cli.hogar.id,
        { metodo: 'llamada', nota: '' },
        lucia.actor,
      )
      expect(verif.ok && verif.valor.metodo).toBe('llamada')
      expect((await lucia.r.verificacionHogar(cli.hogar.id))?.metodo).toBe('llamada')
      const fuera = await lucia.r.ejecutar(
        id,
        { tipo: 'asignar', proveedorId: 'p-marta' },
        lucia.actor,
      )
      expect(!fuera.ok && fuera.error.codigo).toBe('PROVEEDOR_FUERA_DE_ZONA')
      const asignada = await lucia.r.ejecutar(
        id,
        { tipo: 'asignar', proveedorId: ROSA.id },
        lucia.actor,
      )
      expect(asignada.ok && asignada.valor.estado).toBe('asignada')
      if (!asignada.ok) return
      // El código de llegada nunca sale en las lecturas.
      expect(asignada.valor.verificacion.codigoLlegada).toBe(MASCARA_SECRETO)
      expect((await cli.r.obtenerSolicitud(id))?.verificacion.codigoLlegada).toBe(MASCARA_SECRETO)

      // Al asignar se abre el chat: queda en la bitácora (los mensajes, nunca).
      const eventos = await lucia.r.bitacora({ entidadId: id })
      expect(eventos.map((e) => e.accion)).toEqual([
        'chat_abierto',
        'asignar',
        'verificar_comprobante',
        'subir_comprobante',
        'aceptar_cotizacion',
        'cotizar',
        'crear',
      ])
      expect(JSON.stringify(eventos)).not.toMatch(/"(codigoLlegada|qrToken)":"[0-9a-f]{4,}"/)
    })

    it('códigos de llegada: solo el cliente dueño y solo el día del servicio', async () => {
      const { cli, lucia, id } = await solicitudAsignada()
      expect(await cli.r.codigosDeLlegada(id, cli.actor)).toBeNull()
      ahora = MANANA_DEL_SERVICIO
      const codigos = await cli.r.codigosDeLlegada(id, cli.actor)
      expect(codigos?.codigo).toMatch(/^\d{4}$/)
      expect(codigos?.contenidoQr).toMatch(/^FIXER:FX-0001:[a-f0-9]{32}$/)
      expect(await lucia.r.codigosDeLlegada(id, lucia.actor)).toBeNull()
    })

    it('el personal ve sus servicios y la dirección solo desde el día anterior', async () => {
      const { cli, id } = await solicitudAsignada()
      const rosa = await entrar('proveedor', ROSA.telefono)
      const lector = { tipo: 'proveedor' as const, id: ROSA.id }
      const suyos = await rosa.r.listarServiciosDeProveedor(ROSA.id, {
        desde: '2026-11-28',
        hasta: '2026-12-05',
      })
      expect(suyos.map((s: Solicitud) => s.id)).toEqual([id])
      expect((await rosa.r.obtenerServicioParaProveedor(id, ROSA.id))?.id).toBe(id)

      const antes = await rosa.r.obtenerHogarPara(cli.hogar.id, id, lector)
      expect(antes?.privado).toBeNull()
      expect(antes?.ubicacion).toEqual({ municipioId: 'mixco', zona: 7 })
      ahora = '2026-11-29T06:00:00.000Z' // domingo 29, 00:00 en Guatemala
      const diaAnterior = await rosa.r.obtenerHogarPara(cli.hogar.id, id, lector)
      expect(diaAnterior?.privado?.direccion).toBe('5a avenida 10-20, Las Charcas')
      expect(diaAnterior?.privado?.coordenadas).toEqual({ lat: 14.6331, lng: -90.6062 })
    })

    it('el equipo ve la dirección y queda en la bitácora', async () => {
      const { cli, lucia, id } = await solicitudAsignada()
      const vista = await lucia.r.obtenerHogarPara(cli.hogar.id, id, {
        tipo: 'agente',
        id: LUCIA.id,
      })
      expect(vista?.privado?.direccion).toBe('5a avenida 10-20, Las Charcas')
      const [ev] = await lucia.r.bitacora({ entidadId: cli.hogar.id })
      expect(ev?.accion).toBe('vio_direccion')
      expect(ev?.despues).toEqual({ solicitudId: id })
    })

    it('editar la casa: el cambio queda en la bitácora sin el pin; cambiar la dirección pide verificarla otra vez', async () => {
      const { cli, lucia } = await solicitudAsignada()
      const [h] = await cli.r.listarHogares(cli.actor.id)
      const editada = await cli.r.guardarHogar(
        {
          ...h!,
          privado: {
            ...h!.privado,
            direccion: '6a avenida 1-1',
            coordenadas: { lat: 14.64, lng: -90.6 },
          },
        },
        cli.actor,
      )
      expect(editada.ok).toBe(true)
      if (!editada.ok) return
      expect(editada.valor.verificacion ?? null).toBeNull()
      const eventos = await lucia.r.bitacora({ entidadId: h!.id })
      const edicion = eventos.find((e) => e.accion === 'editar')
      expect(JSON.stringify(edicion)).not.toContain('14.64')
      expect(JSON.stringify(edicion)).toContain('6a avenida 1-1')
    })

    it('otro cliente no puede guardar una casa ajena', async () => {
      const ana = await nuevoCliente()
      const beto = await nuevoCliente('55554321', 'Beto Pérez')
      const r = await beto.r.guardarHogar({ ...ana.hogar, alias: 'Mía' }, beto.actor)
      expect(!r.ok && r.error.codigo).toBe('SIN_PERMISO')
    })

    it('archivar una casa la saca de la lista', async () => {
      const { r, actor, hogar } = await nuevoCliente()
      const a = await r.archivarHogar(hogar.id, actor)
      expect(a.ok && a.valor.archivada).toBe(true)
      expect(await r.listarHogares(actor.id)).toHaveLength(0)
    })

    it('cerrar sesión', async () => {
      const { r } = await entrar('proveedor', ROSA.telefono)
      await r.cerrarSesion()
    })
    // ---------- chat del servicio ----------

    it('chat: el cliente escribe, el contacto se oculta y la persona asignada lo lee', async () => {
      const { cli, id } = await solicitudAsignada()
      const enviado = await cli.r.enviarMensaje(id, 'Hola, mi número es 5555 1234', cli.actor)
      expect(enviado.ok).toBe(true)
      if (!enviado.ok) return
      expect(enviado.valor.ocultado).toBe(true)
      expect(enviado.valor.mensaje.texto).not.toContain('5555')

      ahora = '2026-11-28T15:05:00.000Z'
      const rosa = await entrar('proveedor', ROSA.telefono)
      expect((await rosa.r.noLeidos(rosa.actor)).total).toBe(1)
      const conv = await rosa.r.listarMensajes(id, rosa.actor)
      expect(conv.ok).toBe(true)
      if (!conv.ok) return
      expect(conv.valor.rol).toBe('personal')
      expect(conv.valor.puedeEscribir).toBe(true)
      expect(conv.valor.participantes).toEqual({ cliente: 'Ana', personal: 'Rosa' })
      expect(conv.valor.mensajes.map((m) => m.autor.nombre)).toEqual(['Ana'])
      await rosa.r.marcarLeidos(id, rosa.actor)
      expect((await rosa.r.noLeidos(rosa.actor)).total).toBe(0)

      const respuesta = await rosa.r.enviarMensaje(id, 'Voy a las 8', rosa.actor)
      expect(respuesta.ok && respuesta.valor.mensaje.autor.rol).toBe('personal')
      expect((await cli.r.noLeidos(cli.actor)).porSolicitud).toEqual({ [id]: 1 })
      const vacio = await cli.r.enviarMensaje(id, '   ', cli.actor)
      expect(!vacio.ok && vacio.error.codigo).toBe('MENSAJE_VACIO')
    })

    // ---------- «Voy en camino» y llegada con foto ----------

    it('en camino: solo la última ubicación; al llegar con foto se borra', async () => {
      const { cli, id } = await solicitudAsignada()
      ahora = MANANA_DEL_SERVICIO
      const rosa = await entrar('proveedor', ROSA.telefono)
      const sinSalir = await rosa.r.actualizarPosicion(id, CERCA, rosa.actor)
      expect(!sinSalir.ok && sinSalir.error.codigo).toBe('ESTADO_INVALIDO')

      expect((await rosa.r.ejecutar(id, { tipo: 'marcar_en_camino' }, rosa.actor)).ok).toBe(true)
      const lectorCliente = { tipo: 'cliente' as const, id: cli.actor.id }
      expect((await cli.r.posicionEnCamino(id, lectorCliente))?.posicion).toBeNull()
      expect((await rosa.r.actualizarPosicion(id, LEJOS, rosa.actor)).ok).toBe(true)
      const p = await rosa.r.actualizarPosicion(id, CERCA, rosa.actor)
      expect(p.ok && p.valor).toEqual({ ...CERCA, en: MANANA_DEL_SERVICIO })
      const visto = await cli.r.posicionEnCamino(id, lectorCliente)
      expect(visto?.posicion).toEqual({ ...CERCA, en: MANANA_DEL_SERVICIO })
      expect(visto?.vigente).toBe(true)
      expect((visto?.distanciaM ?? 0) > 100 && (visto?.distanciaM ?? 0) < 300).toBe(true)

      const codigos = await cli.r.codigosDeLlegada(id, cli.actor)
      if (!codigos) throw new Error('sin códigos')
      const llegada = await rosa.r.ejecutar(
        id,
        {
          tipo: 'registrar_llegada',
          en: MANANA_DEL_SERVICIO,
          ubicacion: { lat: 14.6331, lng: -90.6062, precisionM: 10 },
          foto: {
            id: 'f-fachada',
            momento: 'fachada',
            tomadaEn: MANANA_DEL_SERVICIO,
            tipoMime: 'image/jpeg',
            miniatura: FOTO_JPEG,
          },
          presencial: { metodo: 'codigo', valor: codigos.codigo },
        },
        rosa.actor,
      )
      expect(llegada.ok && llegada.valor.estado).toBe('en_curso')
      expect(await cli.r.posicionEnCamino(id, lectorCliente)).toBeNull()
      // La foto se ve (miniatura en el mock; enlace que vence con la API).
      const s = await cli.r.obtenerSolicitud(id)
      expect(Boolean(s?.verificacion.llegada?.fotoFachada?.miniatura)).toBe(true)
      // La ubicación nunca va a la bitácora.
      const eventos = await (await entrar('equipo', LUCIA.telefono)).r.bitacora({ entidadId: id })
      expect(JSON.stringify(eventos.filter((e) => e.accion === 'salio_hacia_casa'))).not.toMatch(
        /lat|lng/,
      )
    })

    // ---------- el equipo pide por un cliente que llamó ----------

    it('por teléfono: el equipo abre la cuenta y pide; el cliente acepta la privacidad al entrar', async () => {
      const lucia = await entrar('equipo', LUCIA.telefono, 'agente')
      const c = await lucia.r.crearClientePorEquipo(
        { nombre: 'Carmen', telefono: '5555 9876' },
        lucia.actor,
      )
      if (!c.ok) throw new Error(c.error.codigo)
      expect(c.valor.telefono).toBe('55559876')
      expect(c.valor.privacidadAceptadaEn).toBeNull()
      const otra = await lucia.r.crearClientePorEquipo(
        { nombre: 'Carmen Otra', telefono: '55559876' },
        lucia.actor,
      )
      expect(!otra.ok && otra.error.codigo).toBe('DATOS_INVALIDOS')

      const h = await lucia.r.guardarHogar(
        {
          ...hogarDePrueba(),
          // La ubicación (pin) la pone el cliente desde su teléfono, no el equipo.
          privado: {
            direccion: '5a avenida 10-20, Las Charcas',
            referencias: 'Portón negro',
            acceso: { tipo: 'directo', instrucciones: '' },
            coordenadas: null,
            personasDeConfianza: [],
          },
          id: HOGAR_POR_TELEFONO,
          clienteId: c.valor.id,
          archivada: false,
          creadaEn: ahora,
          actualizadaEn: ahora,
        },
        lucia.actor,
      )
      if (!h.ok) throw new Error(h.error.codigo)
      const datos = {
        idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
        clienteId: c.valor.id,
        hogarId: HOGAR_POR_TELEFONO,
        items: [{ servicioId: 'express', cantidad: 1 }],
        fecha: DIA_SERVICIO,
        turno: 'manana' as const,
        metodoPago: 'tarjeta' as const,
      }
      const s = await lucia.r.crearSolicitudPorEquipo(datos, lucia.actor)
      const otraVez = await lucia.r.crearSolicitudPorEquipo(datos, lucia.actor)
      if (!s.ok || !otraVez.ok) throw new Error('no pidió')
      expect(otraVez.valor.id).toBe(s.valor.id)
      expect(s.valor.origen).toBe('telefono')
      expect(s.valor.privacidadAceptadaEn).toBeNull()

      ahora = '2026-11-28T15:30:00.000Z'
      const carmen = await entrar('cliente', '55559876')
      expect(carmen.actor.id).toBe(c.valor.id)
      expect((await carmen.r.obtenerCliente(c.valor.id))?.privacidadAceptadaEn).toBeNull()
      const listo = await carmen.r.completarCuentaCliente(
        c.valor.id,
        { nombre: 'Carmen López', aceptaPrivacidad: true },
        carmen.actor,
      )
      expect(listo.ok && listo.valor.privacidadAceptadaEn).toBe(ahora)
      expect((await carmen.r.obtenerCliente(c.valor.id))?.nombre).toBe('Carmen López')
      expect(await carmen.r.listarSolicitudesDeCliente(c.valor.id)).toHaveLength(1)
      const acciones = (await lucia.r.bitacora({ entidadId: c.valor.id })).map((e) => e.accion)
      expect(acciones).toEqual(['aceptar_privacidad', 'crear_por_llamada'])
    })

    // ---------- postulaciones ----------

    it('postulaciones: se postula sin cuenta; el equipo anota, mueve y al aprobar nace el personal', async () => {
      const datos = {
        idempotencyKey: 'cf1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
        nombre: 'Marta Sánchez',
        telefono: '55556666',
        correo: null,
        municipioId: 'mixco' as const,
        experiencia: OPCIONES_EXPERIENCIA[1],
        disponibilidad: [OPCIONES_DISPONIBILIDAD[0]],
        sobreTi: 'Trabajé tres años en limpieza de casas.',
        cv: null,
        aceptaPrivacidad: true as const,
      }
      const anonimo = mundo.navegador()
      const p = await anonimo.crearPostulacion(datos)
      if (!p.ok) throw new Error(p.error.codigo)
      expect(p.valor.referencia).toMatch(/^PO-261128-[A-HJ-NP-Z]{4}$/)
      expect(p.valor.etapa).toBe('nueva')
      const repetida = await anonimo.crearPostulacion(datos)
      expect(repetida.ok && repetida.valor.id).toBe(p.valor.id)
      const mala = await anonimo.crearPostulacion({ ...datos, idempotencyKey: 'p-2', telefono: '1' })
      expect(!mala.ok && mala.error.codigo).toBe('DATOS_INVALIDOS')

      const lucia = await entrar('equipo', LUCIA.telefono, 'agente')
      expect(await lucia.r.listarPostulaciones()).toHaveLength(1)
      expect(await lucia.r.listarPostulaciones({ texto: 'marta' })).toHaveLength(1)
      expect(await lucia.r.listarPostulaciones({ etapas: ['aprobada'] })).toHaveLength(0)
      const nota = await lucia.r.agregarNotaPostulacion(p.valor.id, 'Buenas referencias', lucia.actor)
      expect(nota.ok && nota.valor.notas.map((n) => n.texto)).toEqual(['Buenas referencias'])
      const salto = await lucia.r.moverPostulacion(p.valor.id, 'aprobada', lucia.actor)
      expect(!salto.ok && salto.error.codigo).toBe('ESTADO_INVALIDO')
      for (const etapa of ['en_revision', 'entrevista'] as const) {
        const m = await lucia.r.moverPostulacion(p.valor.id, etapa, lucia.actor)
        expect(m.ok && m.valor.etapa).toBe(etapa)
      }
      // Sin los 7 puntos de verificación no se aprueba.
      const sinChecklist = await lucia.r.moverPostulacion(p.valor.id, 'aprobada', lucia.actor)
      expect(!sinChecklist.ok && sinChecklist.error.codigo).toBe('ESTADO_INVALIDO')
      for (const punto of ['dpi', 'antecedentes_penales', 'antecedentes_policiacos', 'referencias', 'prueba_practica', 'contrato_civil', 'gafete'] as const) {
        const d = await lucia.r.decidirVerificacionPersonal(p.valor.id, punto, { estado: 'aprobado', referenciasConfirmadas: 2 }, lucia.actor)
        expect(d.ok).toBe(true)
      }
      const aprobada = await lucia.r.moverPostulacion(p.valor.id, 'aprobada', lucia.actor)
      if (!aprobada.ok) throw new Error(aprobada.error.codigo)
      expect(Boolean(aprobada.valor.proveedorId)).toBe(true)
      expect((await lucia.r.obtenerPostulacion(p.valor.id))?.etapa).toBe('aprobada')
      const personal = await lucia.r.listarProveedores()
      expect(personal.find((x) => x.id === aprobada.valor.proveedorId)?.telefono).toBe('55556666')
    })

    // ---------- archivos y avisos ----------

    it('archivos: el comprobante se revisa por tipo y queda como referencia en la solicitud', async () => {
      const cli = await nuevoCliente()
      const creada = await cli.r.crearSolicitud(pedido(cli.hogar.id), cli.actor)
      if (!creada.ok) throw new Error('no creó')
      const id = creada.valor.id
      const lucia = await entrar('equipo', LUCIA.telefono, 'agente')
      await lucia.r.ejecutar(
        id,
        { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Limpieza básica' },
        lucia.actor,
      )
      await cli.r.ejecutar(id, { tipo: 'aceptar_cotizacion', version: 1 }, cli.actor)

      const texto = await cli.r.subirArchivo({
        proposito: 'comprobante',
        archivo: new Blob(['hola'], { type: 'text/plain' }),
        nombre: 'nota.txt',
        solicitudId: id,
      })
      expect(!texto.ok && texto.error.codigo).toBe('DATOS_INVALIDOS')
      const subido = await cli.r.subirArchivo({
        proposito: 'comprobante',
        archivo: blobJpeg(),
        nombre: 'pago.jpg',
        solicitudId: id,
      })
      if (!subido.ok) throw new Error(subido.error.codigo)
      expect(subido.valor.tipoMime).toBe('image/jpeg')
      const pago = await cli.r.ejecutar(
        id,
        {
          tipo: 'subir_comprobante',
          archivo: {
            nombre: 'pago.jpg',
            tipoMime: 'image/jpeg',
            tamanoBytes: subido.valor.tamanoBytes,
            archivoId: subido.valor.archivoId,
          },
        },
        cli.actor,
      )
      expect(pago.ok && pago.valor.comprobantes[0]?.archivoId).toBe(subido.valor.archivoId)
    })

    it('día a día del personal: disponibilidad, agenda, ganancias y calificaciones, solo para ella', async () => {
      const { id } = await solicitudAsignada()
      const rosa = await entrar('proveedor', ROSA.telefono)
      const disponibilidad = await rosa.r.obtenerDisponibilidad(ROSA.id, rosa.actor)
      const semana = { '1': ['manana' as const], '2': ['manana' as const, 'tarde' as const] }
      const input = { semana, municipios: ['mixco' as const], diasLibres: ['2026-12-24'], enPausa: false }
      // Sin guardar: la de por defecto, con los municipios de su ficha.
      expect(disponibilidad.ok && disponibilidad.valor.municipios).toEqual(['mixco', 'guatemala'])
      const guardada = await rosa.r.guardarDisponibilidad(input, rosa.actor)
      expect(guardada.ok && guardada.valor.diasLibres).toEqual(['2026-12-24'])
      expect(guardada.ok && guardada.valor.semana[2]).toEqual(['manana', 'tarde'])

      // Hoy es sábado 28: en la agenda está su servicio del lunes, con el nombre de pila del cliente.
      const agenda = await rosa.r.agendaPersonal(ROSA.id, rosa.actor)
      if (!agenda.ok) throw new Error(agenda.error.codigo)
      expect(agenda.valor.hoy).toBe('2026-11-28')
      const enAgenda = agenda.valor.dias.flatMap((d) => d.turnos.flatMap((t) => t.servicios))
      expect(enAgenda.map((x) => [x.fecha, x.turno, x.solicitud.id, x.cliente])).toEqual([
        [DIA_SERVICIO, 'manana', id, 'Ana'],
      ])
      expect(JSON.stringify(agenda.valor)).not.toMatch(/Morales|55551234/)

      const ganancias = await rosa.r.gananciasPersonal(ROSA.id, rosa.actor)
      expect(ganancias.ok && ganancias.valor.semana.servicios).toBe(0)
      const calificaciones = await rosa.r.calificacionesPersonal(ROSA.id, rosa.actor)
      expect(calificaciones.ok && calificaciones.valor.comentarios).toEqual([])

      // Nadie más ve lo suyo ni cambia su disponibilidad.
      const lucia = await entrar('equipo', LUCIA.telefono, 'agente')
      expect((await lucia.r.gananciasPersonal(ROSA.id, lucia.actor)).ok).toBe(false)
      expect((await lucia.r.guardarDisponibilidad(input, lucia.actor)).ok).toBe(false)
      expect((await lucia.r.obtenerDisponibilidad(ROSA.id, lucia.actor)).ok).toBe(true)
    })

    it('avisos: el código y la cotización quedan en la bandeja, sin el código ni el teléfono', async () => {
      const cli = await nuevoCliente()
      const creada = await cli.r.crearSolicitud(pedido(cli.hogar.id), cli.actor)
      if (!creada.ok) throw new Error('no creó')
      const lucia = await entrar('equipo', LUCIA.telefono, 'agente')
      await lucia.r.ejecutar(
        creada.valor.id,
        { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Limpieza básica' },
        lucia.actor,
      )
      const avisos = await lucia.r.listarBandejaAvisos()
      const cotizacion = avisos.find((a) => a.tipo === 'cotizacion_lista')
      expect(cotizacion?.destino).toEqual({ tipo: 'cliente', id: cli.actor.id, telefono: '••••••34' })
      expect(cotizacion?.solicitudId).toBe(creada.valor.id)
      const codigos = avisos.filter((a) => a.tipo === 'codigo_acceso')
      expect(codigos.map((a) => a.destino.telefono)).toContain('••••••34')
      expect(JSON.stringify(avisos)).not.toContain(CODIGO)
      expect(JSON.stringify(avisos)).not.toContain('55551234')
    })

    // ---------- operación del equipo ----------

    it('operación del equipo: sugerida, asignar, reenviar aviso, calendario, ficha y reportes', async () => {
      const cli = await nuevoCliente()
      const creada = await cli.r.crearSolicitud(pedido(cli.hogar.id), cli.actor)
      if (!creada.ok) throw new Error('no creó')
      const id = creada.valor.id
      const lucia = await entrar('equipo', LUCIA.telefono, 'agente')
      for (const [r, actor, accion] of [
        [lucia.r, lucia.actor, { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Limpieza básica' }],
        [cli.r, cli.actor, { tipo: 'aceptar_cotizacion', version: 1 }],
        [
          cli.r,
          cli.actor,
          { tipo: 'subir_comprobante', archivo: { nombre: 'pago.jpg', tipoMime: 'image/jpeg', tamanoBytes: 2048 } },
        ],
        [lucia.r, lucia.actor, { tipo: 'verificar_comprobante' }],
      ] as [FixerRepository, Actor, Parameters<FixerRepository['ejecutar']>[1]][]) {
        const x = await r.ejecutar(id, accion, actor)
        if (!x.ok) throw new Error(`${accion.tipo}: ${x.error.codigo}`)
      }
      await lucia.r.verificarHogar(cli.hogar.id, { metodo: 'llamada', nota: '' }, lucia.actor)

      // Asignación sugerida: atiende Mixco y trabaja el lunes en la mañana; Rosa (4.8) antes que Julia (nueva).
      const lista = await bueno(lucia.r.sugerenciasAsignacion(id, lucia.actor))
      expect(lista[0]?.proveedorId).toBe(ROSA.id)
      expect(lista[0]?.apta).toBe(true)
      expect(lista[0]?.motivos.map((m) => m.texto)).toContain('Trabaja en Mixco')
      expect(lista.find((x) => x.proveedorId === 'p-marta')?.apta).toBe(false)
      expect(JSON.stringify(lista)).not.toContain(ROSA.telefono)
      expect((await cli.r.sugerenciasAsignacion(id, cli.actor)).ok).toBe(false)
      const asignada = await lucia.r.ejecutar(id, { tipo: 'asignar', proveedorId: lista[0]!.proveedorId }, lucia.actor)
      expect(asignada.ok && asignada.valor.proveedorId).toBe(ROSA.id)

      const aviso = await bueno(lucia.r.reenviarAviso(id, lucia.actor))
      expect(aviso.tipo).toBe('persona_asignada')
      expect(aviso.destino.telefono).toBe('••••••34')
      const sinPermiso = await cli.r.reenviarAviso(id, cli.actor)
      expect(sinPermiso.ok).toBe(false)

      const cal = await bueno(lucia.r.calendarioDespacho({ desde: DIA_SERVICIO, hasta: DIA_SERVICIO }, lucia.actor))
      const fila = cal.filas.find((f) => f.proveedor.id === ROSA.id)
      const celda = fila?.celdas.find((c) => c.turno === 'manana')
      expect(celda?.servicios.map((s) => s.id)).toEqual([id])
      expect(cal.porAsignar).toHaveLength(0)
      expect((await cli.r.calendarioDespacho({ desde: DIA_SERVICIO, hasta: DIA_SERVICIO }, cli.actor)).ok).toBe(false)
      const largo = await lucia.r.calendarioDespacho({ desde: '2026-11-01', hasta: '2026-12-31' }, lucia.actor)
      expect(!largo.ok && largo.error.codigo).toBe('DATOS_INVALIDOS')

      const ficha = await bueno(lucia.r.fichaCliente(cli.actor.id, lucia.actor))
      expect(ficha.cliente.nombre).toBe('Ana Morales')
      expect(ficha.servicios.map((s) => s.id)).toEqual([id])
      expect(ficha.casas).toHaveLength(1)
      expect(JSON.stringify(ficha)).not.toContain('Las Charcas')
      expect((await cli.r.fichaCliente(cli.actor.id, cli.actor)).ok).toBe(false)

      const rep = await bueno(
        lucia.r.reporteOperacion({ desde: '2026-11-28', hasta: DIA_SERVICIO, agrupacion: 'dia' }, lucia.actor),
      )
      expect(rep.totales.servicios).toBe(1)
      expect(rep.totales.ingresosCentavos).toBe(35000)
      expect(rep.totales.asignadas).toBe(1)
      expect(rep.periodos).toHaveLength(3)
      expect((await cli.r.reporteOperacion({ desde: '2026-11-28', hasta: DIA_SERVICIO, agrupacion: 'dia' }, cli.actor)).ok).toBe(false)
    })
  })
}
