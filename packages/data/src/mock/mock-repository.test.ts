import { describe, expect, it } from 'vitest'
import type { Actor, NuevaSolicitudInput } from '@fixer/domain'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { CLIENTES_DEMO, crearSemilla } from './semilla'

const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
const admin: Actor = { tipo: 'admin', id: 'u-andrea', nombre: 'Andrea Ramírez' }
const rosa: Actor = { tipo: 'personal', id: 'p-rosa', nombre: 'Rosa Méndez' }
const marta: Actor = { tipo: 'personal', id: 'p-marta', nombre: 'Marta Coyoy' }
/** 09:00 en Guatemala. */
const AHORA = new Date('2026-11-28T15:00:00Z')

function repo(reloj: () => Date = () => AHORA) {
  return new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => crearSemilla(AHORA),
    reloj,
    generarCodigoAcceso: () => '123456',
  })
}

const input = (): NuevaSolicitudInput => ({
  idempotencyKey: '0b9d2a52-3c1e-4f0a-8d7b-6e5f4a3b2c1d',
  servicioId: 'limpieza-basica',
  municipioId: 'mixco',
  zona: 7,
  direccion: '5a avenida 10-20',
  referencias: '',
  inmueble: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, notas: '' },
  fecha: '2026-12-05',
  turno: 'tarde',
  cliente: { nombre: 'Ana Morales', telefono: '55551234' },
  aceptaPrivacidad: true,
})

async function entrar(r: MockRepository, telefono: string = CLIENTES_DEMO.gabriela.telefono) {
  await r.solicitarCodigo(telefono)
  const v = await r.verificarCodigo(telefono, '123456')
  if (!v.ok) throw new Error(v.error.mensaje)
  return v.valor
}

describe('MockRepository', () => {
  it('la semilla es consistente y ordenada por antigüedad', async () => {
    const r = repo()
    const lista = await r.listarSolicitudes()
    expect(lista).toHaveLength(11)
    expect(lista[0]!.estado).toBe('cerrada')
    for (let i = 1; i < lista.length; i++) expect(lista[i - 1]!.creadaEn <= lista[i]!.creadaEn).toBe(true)
  })

  it('la semilla también funciona antes del inicio del turno', async () => {
    expect(() => crearSemilla(new Date('2026-11-28T07:00:00Z'))).not.toThrow()
  })

  it('repetir el envío no duplica la solicitud', async () => {
    const r = repo()
    const a = await r.crearSolicitud(input())
    const b = await r.crearSolicitud(input())
    expect(a.ok && b.ok).toBe(true)
    if (a.ok && b.ok) expect(a.valor.id).toBe(b.valor.id)
    expect(await r.listarSolicitudes()).toHaveLength(12)
  })

  it('valida datos y devuelve los campos con error', async () => {
    const r = await repo().crearSolicitud({ ...input(), cliente: { nombre: 'A', telefono: '12' } })
    expect(r.ok).toBe(false)
    if (!r.ok && r.error.codigo === 'DATOS_INVALIDOS') {
      expect(Object.keys(r.error.campos)).toEqual(expect.arrayContaining(['cliente.nombre', 'cliente.telefono']))
    }
  })

  it('una acción rechazada no cambia nada ni escribe bitácora', async () => {
    const r = repo()
    const antes = await r.bitacora()
    const [s] = await r.listarSolicitudes({ estados: ['solicitada'] })
    const res = await r.ejecutar(s!.id, { tipo: 'cerrar' }, agente)
    expect(res.ok).toBe(false)
    expect(await r.bitacora()).toHaveLength(antes.length)
    expect((await r.obtenerSolicitud(s!.id))!.estado).toBe('solicitada')
  })

  it('detecta el choque de horario sembrado para la demo', async () => {
    const r = repo()
    const lista = await r.listarSolicitudes()
    const lista6 = lista.find((s) => s.codigo === 'FX-0006')!
    const res = await r.ejecutar(lista6.id, { tipo: 'asignar', proveedorId: 'p-rosa' }, agente)
    expect(!res.ok && res.error.codigo).toBe('CHOQUE_DE_HORARIO')
  })

  it('cada cambio queda en la bitácora con antes y después', async () => {
    const r = repo()
    const [s] = await r.listarSolicitudes({ estados: ['solicitada'] })
    await r.ejecutar(s!.id, { tipo: 'cotizar', montoCentavos: 30000, detalle: 'Básica' }, agente)
    const [ultimo] = await r.bitacora()
    expect(ultimo).toMatchObject({ accion: 'cotizar', entidadId: s!.id, actor: agente })
    expect(ultimo!.antes).toMatchObject({ estado: 'solicitada' })
  })

  it('solo un admin cambia el catálogo', async () => {
    const r = repo()
    const [p] = await r.listarProveedores()
    expect((await r.guardarProveedor({ ...p!, activo: false }, agente)).ok).toBe(false)
    expect((await r.guardarProveedor({ ...p!, activo: false }, admin)).ok).toBe(true)
  })

  it('busca por nombre o código', async () => {
    const r = repo()
    expect(await r.listarSolicitudes({ texto: 'fx-0003' })).toHaveLength(1)
    expect(await r.listarSolicitudes({ texto: 'castillo' })).toHaveLength(2)
  })
})

describe('acceso con teléfono y código', () => {
  it('entra a una cuenta existente con sus direcciones', async () => {
    const r = repo()
    const { cliente, nuevo, sesion } = await entrar(r)
    expect(nuevo).toBe(false)
    expect(cliente.nombre).toBe('Gabriela Castillo')
    const desdeSesion = await r.clienteDeSesion(sesion.token)
    expect(desdeSesion?.direcciones.map((d) => d.alias)).toEqual(['Casa', 'Casa de mamá', 'Oficina'])
  })

  it('crea la cuenta si es la primera vez', async () => {
    const r = repo()
    const { nuevo, cliente, sesion } = await entrar(r, '5555 9876')
    expect(nuevo).toBe(true)
    expect(cliente.telefono).toBe('55559876')
    expect((await r.actualizarNombre(sesion.token, 'Ana Morales')).ok).toBe(true)
  })

  it('el código es de un solo uso', async () => {
    const r = repo()
    await entrar(r)
    const otra = await r.verificarCodigo(CLIENTES_DEMO.gabriela.telefono, '123456')
    expect(!otra.ok && otra.error.codigo).toBe('CODIGO_INVALIDO')
  })

  it('el código vence', async () => {
    let t = AHORA.getTime()
    const r = repo(() => new Date(t))
    await r.solicitarCodigo('55559876')
    t += 11 * 60_000
    const v = await r.verificarCodigo('55559876', '123456')
    expect(!v.ok && v.error.codigo).toBe('CODIGO_INVALIDO')
  })

  it('se agota tras 5 intentos fallidos', async () => {
    const r = repo()
    await r.solicitarCodigo('55559876')
    for (let i = 0; i < 5; i++) await r.verificarCodigo('55559876', '000000')
    const v = await r.verificarCodigo('55559876', '123456')
    expect(v.ok).toBe(false)
  })

  it('limita cuántos códigos se piden por hora', async () => {
    const r = repo()
    for (let i = 0; i < 3; i++) expect((await r.solicitarCodigo('55559876')).ok).toBe(true)
    const cuarto = await r.solicitarCodigo('55559876')
    expect(!cuarto.ok && cuarto.error.codigo).toBe('DEMASIADOS_CODIGOS')
  })

  it('la sesión cerrada ya no sirve', async () => {
    const r = repo()
    const { sesion } = await entrar(r)
    await r.cerrarSesion(sesion.token)
    expect(await r.clienteDeSesion(sesion.token)).toBeNull()
  })
})

describe('direcciones guardadas', () => {
  it('agrega, edita y quita sin perder el historial', async () => {
    const r = repo()
    const { sesion } = await entrar(r, '55559876')
    const d = await r.guardarDireccion(sesion.token, {
      alias: 'Casa',
      municipioId: 'mixco',
      zona: 7,
      direccion: '5a avenida 10-20',
      inmueble: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false },
    })
    expect(d.ok).toBe(true)
    if (!d.ok) return
    const editada = await r.guardarDireccion(sesion.token, {
      id: d.valor.id,
      alias: 'Mi casa',
      municipioId: 'mixco',
      zona: 7,
      direccion: '5a avenida 10-20',
      inmueble: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false },
    })
    expect(editada.ok && editada.valor.alias).toBe('Mi casa')
    expect((await r.quitarDireccion(sesion.token, d.valor.id)).ok).toBe(true)
    expect((await r.clienteDeSesion(sesion.token))?.direcciones).toHaveLength(0)
    const eventos = (await r.bitacora()).filter((e) => e.entidad === 'cliente').map((e) => e.accion)
    expect(eventos).toEqual(expect.arrayContaining(['agregar_direccion', 'editar_direccion', 'quitar_direccion']))
  })

  it('cambiar el lugar quita la verificación', async () => {
    const r = repo()
    const { sesion, cliente } = await entrar(r)
    const casa = cliente.direcciones.find((d) => d.alias === 'Casa')!
    expect(casa.verificacion).not.toBeNull()
    const { id, alias, municipioId, zona, referencias, inmueble } = casa
    const mismo = await r.guardarDireccion(sesion.token, { id, alias: 'Casa principal', municipioId, zona, direccion: casa.direccion, referencias, inmueble })
    expect(mismo.ok && mismo.valor.verificacion).not.toBeNull()
    const otro = await r.guardarDireccion(sesion.token, { id, alias, municipioId, zona, direccion: '1a calle 1-1', referencias, inmueble })
    expect(otro.ok && otro.valor.verificacion).toBeNull()
  })

  it('no se puede tocar la dirección de otro cliente', async () => {
    const r = repo()
    const gabriela = await entrar(r)
    const otro = await entrar(r, '55559876')
    const ajena = gabriela.cliente.direcciones[0]!.id
    expect((await r.quitarDireccion(otro.sesion.token, ajena)).ok).toBe(false)
  })
})

describe('solicitar con una dirección guardada', () => {
  it('toma el lugar de la dirección guardada y hereda su verificación', async () => {
    const r = repo()
    const { sesion, cliente } = await entrar(r)
    const casa = cliente.direcciones.find((d) => d.alias === 'Casa')!
    const res = await r.crearSolicitud(
      { ...input(), direccionId: casa.id, direccion: 'esto se ignora', cliente: { nombre: 'Gabriela Castillo', telefono: '99999999' } },
      sesion.token,
    )
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.valor.clienteId).toBe(cliente.id)
    expect(res.valor.direccion).toBe(casa.direccion)
    expect(res.valor.cliente.telefono).toBe(CLIENTES_DEMO.gabriela.telefono)
    expect(res.valor.direccionVerificada).toEqual(casa.verificacion)
    expect((await r.misSolicitudes(sesion.token))[0]!.id).toBe(res.valor.id)
  })

  it('verificar la dirección en el panel la deja verificada en la cuenta', async () => {
    const r = repo()
    const { sesion, cliente } = await entrar(r)
    const oficina = cliente.direcciones.find((d) => d.alias === 'Oficina')!
    const res = await r.crearSolicitud({ ...input(), direccionId: oficina.id }, sesion.token)
    if (!res.ok) throw new Error(res.error.mensaje)
    await r.ejecutar(res.valor.id, { tipo: 'verificar_direccion', metodo: 'llamada', nota: 'Confirmó recepción' }, agente)
    const actualizada = (await r.clienteDeSesion(sesion.token))!.direcciones.find((d) => d.id === oficina.id)!
    expect(actualizada.verificacion?.metodo).toBe('llamada')
  })
})

describe('llegada y vista del personal', () => {
  async function servicioDeHoy(r: MockRepository) {
    const s = (await r.listarSolicitudes()).find((x) => x.codigo === 'FX-0011')!
    return s
  }

  it('las lecturas nunca traen el QR ni el PIN', async () => {
    const r = repo()
    const s = await servicioDeHoy(r)
    expect(s.llegada?.pin).toBe('••••')
    expect((await r.obtenerPorToken(s.token))?.llegada?.qrToken).toBe('••••')
  })

  it('el cliente ve sus códigos solo el día del servicio', async () => {
    const r = repo()
    const hoy = await servicioDeHoy(r)
    const codigos = await r.codigosDeLlegada(hoy.token)
    expect(codigos?.pin).toMatch(/^\d{4}$/)
    expect(codigos?.contenidoQr).toMatch(/^FIXER:FX-0011:[a-f0-9]{32}$/)
    const manana = (await r.listarSolicitudes()).find((x) => x.codigo === 'FX-0004')!
    expect(await r.codigosDeLlegada(manana.token)).toBeNull()
  })

  it('la persona asignada ve sus servicios sin teléfono del cliente', async () => {
    const r = repo()
    const servicios = await r.serviciosDePersonal('p-rosa')
    expect(servicios.map((s) => s.codigo)).toEqual(['FX-0011', 'FX-0004'])
    expect(JSON.stringify(servicios)).not.toContain(CLIENTES_DEMO.gabriela.telefono)
    expect(servicios[0]!.nombreCliente).toBe('Gabriela')
  })

  it('registra la llegada con el PIN y luego termina', async () => {
    const r = repo()
    const hoy = await servicioDeHoy(r)
    const { pin } = (await r.codigosDeLlegada(hoy.token))!
    const llegada = await r.ejecutarComoPersonal(hoy.id, { tipo: 'registrar_llegada', metodo: 'pin', codigo: pin }, rosa)
    expect(llegada.ok && llegada.valor.estado).toBe('en_curso')
    expect(await r.codigosDeLlegada(hoy.token)).toBeNull()
    const fin = await r.ejecutarComoPersonal(hoy.id, { tipo: 'finalizar' }, rosa)
    expect(fin.ok && fin.valor.estado).toBe('finalizada')
  })

  it('un PIN incorrecto queda registrado aunque la acción falle', async () => {
    const r = repo()
    const hoy = await servicioDeHoy(r)
    const { pin } = (await r.codigosDeLlegada(hoy.token))!
    const malo = pin === '0000' ? '1111' : '0000'
    const res = await r.ejecutarComoPersonal(hoy.id, { tipo: 'registrar_llegada', metodo: 'pin', codigo: malo }, rosa)
    expect(!res.ok && res.error.codigo).toBe('CODIGO_INCORRECTO')
    expect(res.ok || 'persistir' in res.error).toBe(false)
    expect((await r.obtenerSolicitud(hoy.id))!.llegada?.intentosFallidos).toBe(1)
    const [ultimo] = await r.bitacora({ entidadId: hoy.id })
    expect(ultimo!.accion).toBe('llegada_codigo_incorrecto')
    expect(JSON.stringify(ultimo)).not.toContain(pin)
  })

  it('otra persona no puede registrar la llegada', async () => {
    const r = repo()
    const hoy = await servicioDeHoy(r)
    const { pin } = (await r.codigosDeLlegada(hoy.token))!
    const res = await r.ejecutarComoPersonal(hoy.id, { tipo: 'registrar_llegada', metodo: 'pin', codigo: pin }, marta)
    expect(!res.ok && res.error.codigo).toBe('SIN_PERMISO')
  })

  it('el cliente actúa con su enlace', async () => {
    const r = repo()
    const s = (await r.listarSolicitudes()).find((x) => x.codigo === 'FX-0007')!
    const res = await r.ejecutarPorToken(s.token, { tipo: 'aceptar_cotizacion', version: 1 })
    expect(res.ok && res.valor.estado).toBe('confirmada')
    const [ultimo] = await r.bitacora({ entidadId: s.id })
    expect(ultimo!.actor).toMatchObject({ tipo: 'cliente', id: CLIENTES_DEMO.paola.id })
  })
})
