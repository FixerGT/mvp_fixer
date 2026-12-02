import {
  MASCARA_SECRETO,
  SERVICIOS_INICIALES,
  type Actor,
  type NuevoHogarInput,
  type Solicitud,
  type TipoCuenta,
} from '@fixer/domain'
import { PROVEEDORES_DEMO } from '../mock/semilla'
import type { FixerRepository } from '../repositorio'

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

  async function entrar(tipo: TipoCuenta, telefono: string, rol?: Actor['tipo']) {
    const r = mundo.navegador()
    const pedido = await r.solicitarCodigo({ tipo, telefono })
    if (!pedido.ok) throw new Error(`no se pudo pedir el código: ${pedido.error.codigo}`)
    const v = await r.verificarCodigo({ tipo, telefono, codigo: CODIGO })
    if (!v.ok || v.valor.resultado !== 'sesion') throw new Error(`no entró: ${JSON.stringify(v)}`)
    const actor: Actor = {
      tipo: rol ?? (tipo === 'equipo' ? 'agente' : tipo),
      id: v.valor.cuenta.id,
      nombre: v.valor.cuenta.nombre,
    }
    return { r, actor }
  }

  async function nuevoCliente(telefono = '55551234', nombre = 'Ana Morales') {
    const r = mundo.navegador()
    const pedido = await r.solicitarCodigo({ tipo: 'cliente', telefono })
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

  const pedido = (hogarId: string, idempotencyKey = '0b9d2a52-3c1e-4f0a-8d7b-6e5f4a3b2c1d') => ({
    idempotencyKey,
    hogarId,
    items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
    fecha: DIA_SERVICIO,
    turno: 'manana' as const,
    metodoPago: 'transferencia' as const,
    aceptaPrivacidad: true as const,
  })

  /** Cliente con solicitud asignada a Rosa: cotizada, aceptada, pagada y con la casa verificada. */
  async function solicitudAsignada() {
    const cli = await nuevoCliente()
    const creada = await cli.r.crearSolicitud(pedido(cli.hogar.id), cli.actor)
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

    it('máximo 3 códigos por teléfono por hora, sumando las entradas', async () => {
      const r = mundo.navegador()
      expect((await r.solicitarCodigo({ tipo: 'cliente', telefono: '55551234' })).ok).toBe(true)
      expect((await r.solicitarCodigo({ tipo: 'proveedor', telefono: '55551234' })).ok).toBe(true)
      expect((await r.solicitarCodigo({ tipo: 'equipo', telefono: '55551234' })).ok).toBe(true)
      const cuarto = await r.solicitarCodigo({ tipo: 'cliente', telefono: '55551234' })
      expect(!cuarto.ok && cuarto.error.codigo).toBe('DEMASIADOS_CODIGOS')
      ahora = '2026-11-28T16:00:00.001Z'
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
      expect(usuarios.map((u) => u.id).sort()).toEqual([ANDREA.id, LUCIA.id])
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

      // Los eventos del chat (`chat_*`) son de la fase 3B: el mock los registra, el servidor todavía no.
      const eventos = (await lucia.r.bitacora({ entidadId: id })).filter(
        (e) => !e.accion.startsWith('chat_'),
      )
      expect(eventos.map((e) => e.accion)).toEqual([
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
  })
}
