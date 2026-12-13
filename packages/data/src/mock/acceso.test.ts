import { aprobarLosSietePuntos } from './verificar-prueba'
import type { Actor, TipoCuenta } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { MockRepository, type EstadoDemo } from './mock-repository'
import { TELEFONO_PRUEBA, crearSemilla } from './semilla'

const INICIO = '2026-11-28T15:00:00.000Z'
const CODIGO = '123456'
const ANDREA = '55550201'
const LUCIA = '55550202'
const ROSA = '55550101'

const hogarNuevo = () => ({
  alias: 'Casa',
  tipo: 'casa' as const,
  habitaciones: 3,
  banos: 2,
  niveles: 1,
  mascotas: false,
  ubicacion: { municipioId: 'guatemala' as const, zona: 10 },
  privado: {
    direccion: '10 calle 5-20',
    referencias: '',
    acceso: { tipo: 'directo' as const, instrucciones: '' },
    coordenadas: null,
    personasDeConfianza: [],
  },
})

/** Mock con reloj que se puede adelantar y código fijo. */
function repo(semilla: () => EstadoDemo = crearSemilla) {
  let ahora = new Date(INICIO).getTime()
  const almacen = almacenEnMemoria()
  const r = new MockRepository({
    almacen,
    semilla,
    reloj: () => new Date(ahora).toISOString(),
    generarCodigoAcceso: () => CODIGO,
  })
  return {
    r,
    almacen,
    adelantar: (minutos: number) => {
      ahora += minutos * 60_000
    },
  }
}

it('la cuenta de prueba entra al panel y al personal, y en clientes registra', async () => {
  const { r } = repo()
  const panel = await r.entrarConCodigoDePiloto({ tipo: 'equipo', telefono: TELEFONO_PRUEBA })
  expect(panel.ok && panel.valor.resultado === 'sesion' && panel.valor.cuenta.nombre).toBe('Cuenta de prueba')
  const personal = await r.entrarConCodigoDePiloto({ tipo: 'proveedor', telefono: TELEFONO_PRUEBA })
  expect(personal.ok && personal.valor.resultado === 'sesion' && personal.valor.cuenta.nombre).toBe(
    'Cuenta de prueba',
  )
  const cliente = await r.entrarConCodigoDePiloto({ tipo: 'cliente', telefono: TELEFONO_PRUEBA })
  expect(cliente.ok && cliente.valor.resultado).toBe('alta')
})

async function entrar(r: MockRepository, tipo: TipoCuenta, telefono: string) {
  const pedido = await r.solicitarCodigo({ tipo, telefono })
  if (!pedido.ok) throw new Error(pedido.error.mensaje)
  return r.verificarCodigo({ tipo, telefono, codigo: CODIGO })
}

describe('acceso por código (mock)', () => {
  it('pedir código responde igual exista o no la cuenta', async () => {
    const { r } = repo()
    const conCuenta = await r.solicitarCodigo({ tipo: 'proveedor', telefono: ROSA })
    const sinCuenta = await r.solicitarCodigo({ tipo: 'proveedor', telefono: '55557777' })
    const equipoDesconocido = await r.solicitarCodigo({ tipo: 'equipo', telefono: '55558888' })
    expect(conCuenta.ok && sinCuenta.ok && equipoDesconocido.ok).toBe(true)
    if (!conCuenta.ok || !sinCuenta.ok) return
    expect(Object.keys(sinCuenta.valor).sort()).toEqual(Object.keys(conCuenta.valor).sort())
    expect(sinCuenta.valor.expiraEn).toBe(conCuenta.valor.expiraEn)
  })

  it('rechaza teléfonos que no son de Guatemala', async () => {
    const { r } = repo()
    const res = await r.solicitarCodigo({ tipo: 'cliente', telefono: '123' })
    expect(!res.ok && res.error.codigo).toBe('DATOS_INVALIDOS')
  })

  it('código válido abre una sesión de 30 días', async () => {
    const { r } = repo()
    const res = await entrar(r, 'proveedor', ROSA)
    expect(res.ok).toBe(true)
    if (!res.ok || res.valor.resultado !== 'sesion') throw new Error('sin sesión')
    expect(res.valor.cuenta.id).toBe('p-rosa')
    expect(res.valor.sesion.tipo).toBe('proveedor')
    expect(res.valor.sesion.expiraEn).toBe('2026-12-28T15:00:00.000Z')
    expect(r.sesionActiva(res.valor.sesion.token!)?.cuentaId).toBe('p-rosa')
  })

  it('código vencido no sirve', async () => {
    const { r, adelantar } = repo()
    await r.solicitarCodigo({ tipo: 'proveedor', telefono: ROSA })
    adelantar(11)
    const res = await r.verificarCodigo({ tipo: 'proveedor', telefono: ROSA, codigo: CODIGO })
    expect(!res.ok && res.error.codigo).toBe('CODIGO_VENCIDO')
  })

  it('el código es de un solo uso', async () => {
    const { r } = repo()
    expect((await entrar(r, 'equipo', ANDREA)).ok).toBe(true)
    const otra = await r.verificarCodigo({ tipo: 'equipo', telefono: ANDREA, codigo: CODIGO })
    expect(!otra.ok && otra.error.codigo).toBe('CODIGO_VENCIDO')
  })

  it('después de 5 intentos fallidos hay que pedir otro código', async () => {
    const { r } = repo()
    await r.solicitarCodigo({ tipo: 'cliente', telefono: '55559876' })
    for (let i = 0; i < 4; i++) {
      const mal = await r.verificarCodigo({ tipo: 'cliente', telefono: '55559876', codigo: '000000' })
      expect(!mal.ok && mal.error.codigo).toBe('CODIGO_NO_COINCIDE')
    }
    const quinto = await r.verificarCodigo({ tipo: 'cliente', telefono: '55559876', codigo: '000000' })
    expect(!quinto.ok && quinto.error.codigo).toBe('INTENTOS_AGOTADOS')
    const bueno = await r.verificarCodigo({ tipo: 'cliente', telefono: '55559876', codigo: CODIGO })
    expect(bueno.ok).toBe(false)
  })

  it('espera entre códigos de la misma entrada; otra entrada no se bloquea', async () => {
    const { r, adelantar } = repo()
    expect((await r.solicitarCodigo({ tipo: 'cliente', telefono: '55559876' })).ok).toBe(true)
    const repetido = await r.solicitarCodigo({ tipo: 'cliente', telefono: '55559876' })
    expect(!repetido.ok && repetido.error.codigo).toBe('DEMASIADOS_CODIGOS')
    expect((await r.solicitarCodigo({ tipo: 'proveedor', telefono: '55559876' })).ok).toBe(true)
    adelantar(1) // 60 s
    expect((await r.solicitarCodigo({ tipo: 'cliente', telefono: '55559876' })).ok).toBe(true)
  })

  it('cliente nuevo: verifica el teléfono, da su nombre y su primera casa', async () => {
    const { r, adelantar } = repo()
    const v = await entrar(r, 'cliente', '59990001')
    if (!v.ok || v.valor.resultado !== 'alta') throw new Error('se esperaba alta')
    expect(v.valor.telefono).toBe('59990001')
    expect(await r.buscarClientes()).toHaveLength(0)

    const alta = await r.crearCuentaCliente({ permisoAlta: v.valor.permisoAlta, nombre: 'María', primerHogar: hogarNuevo() })
    if (!alta.ok) throw new Error(alta.error.mensaje)
    expect(alta.valor.cliente).toMatchObject({ nombre: 'María', telefono: '59990001' })
    expect(alta.valor.cliente).not.toHaveProperty('contrasenaHash')
    expect(alta.valor.sesion).toMatchObject({ tipo: 'cliente', cuentaId: alta.valor.cliente.id })
    expect(await r.listarHogares(alta.valor.cliente.id)).toHaveLength(1)

    // El permiso de alta es de un solo uso.
    const otra = await r.crearCuentaCliente({ permisoAlta: v.valor.permisoAlta, nombre: 'Copia', primerHogar: hogarNuevo() })
    expect(!otra.ok && otra.error.codigo).toBe('ALTA_VENCIDA')

    // La próxima vez entra directo a su cuenta (pasada la espera entre códigos).
    adelantar(1)
    const vuelta = await entrar(r, 'cliente', '59990001')
    expect(vuelta.ok && vuelta.valor.resultado === 'sesion' && vuelta.valor.cuenta.nombre).toBe('María')
  })

  it('el alta no acepta permisos inventados ni vencidos', async () => {
    const { r, adelantar } = repo()
    const inventado = await r.crearCuentaCliente({ permisoAlta: 'x', nombre: 'Ana', primerHogar: hogarNuevo() })
    expect(!inventado.ok && inventado.error.codigo).toBe('ALTA_VENCIDA')

    const v = await entrar(r, 'cliente', '59990002')
    if (!v.ok || v.valor.resultado !== 'alta') throw new Error('se esperaba alta')
    adelantar(31)
    const tarde = await r.crearCuentaCliente({ permisoAlta: v.valor.permisoAlta, nombre: 'Ana', primerHogar: hogarNuevo() })
    expect(!tarde.ok && tarde.error.codigo).toBe('ALTA_VENCIDA')
  })

  it('equipo: entra con su teléfono y el rol sale de su cuenta', async () => {
    const { r } = repo()
    const andrea = await entrar(r, 'equipo', ANDREA)
    expect(andrea.ok && andrea.valor.resultado === 'sesion' && andrea.valor.cuenta).toMatchObject({ id: 'u-andrea', rol: 'admin' })
    const lucia = await entrar(r, 'equipo', LUCIA)
    expect(lucia.ok && lucia.valor.resultado === 'sesion' && lucia.valor.cuenta).toMatchObject({ id: 'u-lucia', rol: 'agente' })
  })

  it('equipo: un teléfono sin acceso o desactivado no entra al panel', async () => {
    const { r } = repo(() => {
      const s = crearSemilla()
      return { ...s, usuarios: s.usuarios.map((u) => (u.id === 'u-lucia' ? { ...u, activo: false } : u)) }
    })
    const extrano = await entrar(r, 'equipo', '55558888')
    expect(!extrano.ok && extrano.error.codigo).toBe('SIN_CUENTA')
    const inactiva = await entrar(r, 'equipo', LUCIA)
    expect(!inactiva.ok && inactiva.error.codigo).toBe('SIN_CUENTA')
  })

  it('un teléfono de cliente no abre el panel', async () => {
    const { r } = repo()
    const v = await entrar(r, 'equipo', ROSA)
    expect(!v.ok && v.error.codigo).toBe('SIN_CUENTA')
  })

  it('proveedor: solo entra si ya fue aprobado y está activo', async () => {
    const { r, adelantar } = repo()
    const admin: Actor = { tipo: 'admin', id: 'u-andrea', nombre: 'Andrea Ramírez' }
    const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
    const postulacion = await r.crearPostulacion({
      idempotencyKey: 'bf1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      nombre: 'Julia Ajú',
      telefono: '55556666',
      municipioId: 'mixco',
      experiencia: 'Más de 5 años',
      disponibilidad: ['Mañana 8:00–12:00'],
      sobreTi: 'Limpio casas desde hace cinco años.',
      aceptaPrivacidad: true,
    })
    if (!postulacion.ok) throw new Error(postulacion.error.mensaje)

    // Postulada pero sin aprobar: no entra.
    const antes = await entrar(r, 'proveedor', '55556666')
    expect(!antes.ok && antes.error.codigo).toBe('SIN_CUENTA')

    // Aprobada: ya puede entrar (pasada la espera entre códigos).
    await r.moverPostulacion(postulacion.valor.id, 'en_revision', agente)
    await r.moverPostulacion(postulacion.valor.id, 'entrevista', agente)
    await aprobarLosSietePuntos(r, postulacion.valor.id, admin)
    expect((await r.moverPostulacion(postulacion.valor.id, 'aprobada', admin)).ok).toBe(true)
    adelantar(1)
    const despues = await entrar(r, 'proveedor', '55556666')
    expect(despues.ok && despues.valor.resultado).toBe('sesion')

    // Proveedor desactivado: no entra.
    const rosa = (await r.listarProveedores()).find((p) => p.id === 'p-rosa')!
    await r.guardarProveedor({ ...rosa, activo: false }, admin)
    const inactiva = await entrar(r, 'proveedor', ROSA)
    expect(!inactiva.ok && inactiva.error.codigo).toBe('SIN_CUENTA')
  })

  it('cerrar sesión la invalida', async () => {
    const { r } = repo()
    const v = await entrar(r, 'cliente', '59990003')
    if (!v.ok || v.valor.resultado !== 'alta') throw new Error('se esperaba alta')
    const alta = await r.crearCuentaCliente({ permisoAlta: v.valor.permisoAlta, nombre: 'Ana', primerHogar: hogarNuevo() })
    if (!alta.ok) throw new Error(alta.error.mensaje)
    const token = alta.valor.sesion.token!
    expect(r.sesionActiva(token)).not.toBeNull()
    await r.cerrarSesion(token)
    expect(r.sesionActiva(token)).toBeNull()
  })

  it('el estado no guarda contraseñas ni PIN', async () => {
    const { r, almacen } = repo()
    await entrar(r, 'equipo', ANDREA)
    expect(almacen.leer()).not.toMatch(/contrasena|pin"/i)
  })
})

describe('equipo (mock)', () => {
  const admin: Actor = { tipo: 'admin', id: 'u-andrea', nombre: 'Andrea Ramírez' }

  it('guardar un usuario exige un teléfono válido y único', async () => {
    const { r } = repo()
    const sinTel = await r.guardarUsuario({ id: 'u-nuevo', nombre: 'Nuevo', telefono: '12', rol: 'agente', activo: true }, admin)
    expect(!sinTel.ok && sinTel.error.codigo).toBe('DATOS_INVALIDOS')
    const repetido = await r.guardarUsuario({ id: 'u-nuevo', nombre: 'Nuevo', telefono: LUCIA, rol: 'agente', activo: true }, admin)
    expect(!repetido.ok && repetido.error.codigo).toBe('DATOS_INVALIDOS')
    const bien = await r.guardarUsuario({ id: 'u-nuevo', nombre: 'Nuevo', telefono: '5555 0203', rol: 'agente', activo: true }, admin)
    expect(bien.ok && bien.valor.telefono).toBe('55550203')
    const entra = await entrar(r, 'equipo', '55550203')
    expect(entra.ok && entra.valor.resultado).toBe('sesion')
  })

  it('completa el teléfono del equipo en datos guardados antes del acceso por código', async () => {
    const viejo = crearSemilla()
    viejo.usuarios = viejo.usuarios.map(({ telefono: _t, ...u }) => u as never)
    const almacen = almacenEnMemoria()
    almacen.escribir(JSON.stringify(viejo))
    const r = new MockRepository({ almacen, semilla: crearSemilla, reloj: () => INICIO, generarCodigoAcceso: () => CODIGO })
    expect((await r.listarUsuarios()).map((u) => u.telefono)).toEqual([ANDREA, LUCIA, TELEFONO_PRUEBA])
  })
})
