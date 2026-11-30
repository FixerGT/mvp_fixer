import type { Actor, Hogar } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

const AHORA = '2026-11-28T16:00:00.000Z'
const CODIGO = '123456'
const TELEFONO = '55559876'
const lucia: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
const rosa: Actor = { tipo: 'proveedor', id: 'p-rosa', nombre: 'Rosa Méndez' }

function repo() {
  let n = 0
  return new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: crearSemilla,
    reloj: () => AHORA,
    generarId: () => `id-${++n}`,
    generarCodigoAcceso: () => CODIGO,
  })
}

function casa(clienteId: string, id = 'h-1'): Hogar {
  return {
    id,
    clienteId,
    alias: 'Casa',
    tipo: 'casa',
    habitaciones: 2,
    banos: 1,
    niveles: 1,
    mascotas: false,
    ubicacion: { municipioId: 'guatemala', zona: 10 },
    privado: {
      direccion: '5ta av 12-34',
      referencias: '',
      acceso: { tipo: 'directo', instrucciones: '' },
      coordenadas: null,
      personasDeConfianza: [],
    },
    archivada: false,
    creadaEn: AHORA,
    actualizadaEn: AHORA,
  }
}

const pedido = (clienteId: string, hogarId = 'h-1') => ({
  idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
  clienteId,
  hogarId,
  items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
  fecha: '2026-11-30',
  turno: 'manana' as const,
  metodoPago: 'efectivo' as const,
})

async function clienteConCasa(r: MockRepository) {
  const c = await r.crearClientePorEquipo({ nombre: 'Carmen', telefono: '5555 9876' }, lucia)
  if (!c.ok) throw new Error(c.error.mensaje)
  const h = await r.guardarHogar(casa(c.valor.id), lucia)
  if (!h.ok) throw new Error(h.error.mensaje)
  return c.valor
}

describe('el equipo pide por un cliente que llamó (mock)', () => {
  it('abre la cuenta, agrega la casa y pide la limpieza, todo en la bitácora con Lucía', async () => {
    const r = repo()
    const cliente = await clienteConCasa(r)
    const s = await r.crearSolicitudPorEquipo(pedido(cliente.id), lucia)
    if (!s.ok) throw new Error(s.error.mensaje)
    expect(s.valor).toMatchObject({ clienteId: cliente.id, origen: 'telefono', privacidadAceptadaEn: null })

    const bitacora = await r.bitacora()
    const deLucia = bitacora.filter((ev) => ev.actor.id === 'u-lucia').map((ev) => `${ev.entidad}:${ev.accion}`)
    expect(deLucia.sort()).toEqual(['cliente:crear_por_llamada', 'hogar:crear', 'solicitud:crear'])
    expect(await r.buscarClientes('9876')).toHaveLength(1)
  })

  it('reintentar con la misma clave no duplica la solicitud', async () => {
    const r = repo()
    const cliente = await clienteConCasa(r)
    const a = await r.crearSolicitudPorEquipo(pedido(cliente.id), lucia)
    const b = await r.crearSolicitudPorEquipo(pedido(cliente.id), lucia)
    expect(a.ok && b.ok && a.valor.id === b.valor.id).toBe(true)
    expect(await r.listarSolicitudes()).toHaveLength(1)
  })

  it('el personal no abre cuentas ni pide; nadie pide con la casa de otro cliente', async () => {
    const r = repo()
    const cliente = await clienteConCasa(r)
    const c = await r.crearClientePorEquipo({ nombre: 'Otro Cliente', telefono: '55551111' }, rosa)
    expect(c.ok).toBe(false)
    expect((await r.crearSolicitudPorEquipo(pedido(cliente.id), rosa)).ok).toBe(false)

    const otro = await r.crearClientePorEquipo({ nombre: 'Otro Cliente', telefono: '55551111' }, lucia)
    if (!otro.ok) throw new Error()
    const ajena = await r.crearSolicitudPorEquipo(pedido(otro.valor.id, 'h-1'), lucia)
    expect(ajena.ok).toBe(false)
    if (!ajena.ok) expect(ajena.error.codigo).toBe('NO_ENCONTRADA')
  })

  it('un agente no edita una casa guardada', async () => {
    const r = repo()
    const cliente = await clienteConCasa(r)
    const editada = await r.guardarHogar({ ...casa(cliente.id), alias: 'Otra' }, lucia)
    expect(editada.ok).toBe(false)
  })

  it('el cliente entra con su código, acepta la privacidad una vez y ve su casa y su solicitud', async () => {
    const r = repo()
    const cliente = await clienteConCasa(r)
    await r.crearSolicitudPorEquipo(pedido(cliente.id), lucia)

    await r.solicitarCodigo({ tipo: 'cliente', telefono: TELEFONO })
    const acceso = await r.verificarCodigo({ tipo: 'cliente', telefono: TELEFONO, codigo: CODIGO })
    if (!acceso.ok || acceso.valor.resultado !== 'sesion') throw new Error('debía abrir sesión')
    expect(acceso.valor.cuenta.id).toBe(cliente.id)

    const yo: Actor = { tipo: 'cliente', id: cliente.id, nombre: cliente.nombre }
    const porEquipo = await r.completarCuentaCliente(
      cliente.id,
      { nombre: 'Carmen López', aceptaPrivacidad: true },
      lucia,
    )
    expect(porEquipo.ok).toBe(false)

    const listo = await r.completarCuentaCliente(cliente.id, { nombre: 'Carmen López', aceptaPrivacidad: true }, yo)
    if (!listo.ok) throw new Error(listo.error.mensaje)
    expect(listo.valor).toMatchObject({ nombre: 'Carmen López', privacidadAceptadaEn: AHORA })
    expect((await r.obtenerCliente(cliente.id))?.privacidadAceptadaEn).toBe(AHORA)

    expect(await r.listarHogares(cliente.id)).toHaveLength(1)
    expect(await r.listarSolicitudesDeCliente(cliente.id)).toHaveLength(1)
    const aceptaciones = (await r.bitacora()).filter((ev) => ev.accion === 'aceptar_privacidad')
    expect(aceptaciones).toHaveLength(1)
    expect(aceptaciones[0]?.actor.tipo).toBe('cliente')
  })
})
