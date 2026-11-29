import { describe, expect, it } from 'vitest'
import type { Actor, NuevaSolicitudInput } from '@fixer/domain'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
const admin: Actor = { tipo: 'admin', id: 'u-andrea', nombre: 'Andrea Ramírez' }

const AHORA = new Date('2026-11-28T15:00:00Z')

function repo() {
  return new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => crearSemilla(AHORA),
    reloj: () => AHORA,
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

describe('MockRepository', () => {
  it('la semilla es consistente y ordenada por antigüedad', async () => {
    const r = repo()
    const lista = await r.listarSolicitudes()
    expect(lista).toHaveLength(20)
    expect(lista[0]!.estado).toBe('cerrada')
    for (let i = 1; i < lista.length; i++) expect(lista[i - 1]!.creadaEn <= lista[i]!.creadaEn).toBe(true)
  })

  it('repetir el envío no duplica la solicitud', async () => {
    const r = repo()
    const a = await r.crearSolicitud(input())
    const b = await r.crearSolicitud(input())
    expect(a.ok && b.ok).toBe(true)
    if (a.ok && b.ok) expect(a.valor.id).toBe(b.valor.id)
    expect(await r.listarSolicitudes()).toHaveLength(21)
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
    const hector = lista.find((s) => s.cliente.nombre === 'Héctor Gómez')!
    const res = await r.ejecutar(hector.id, { tipo: 'asignar', proveedorId: 'p-rosa' }, agente)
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
    expect(await r.listarSolicitudes({ texto: 'gabriela castillo' })).toHaveLength(3)
  })

  it('si pasa un día, la demo se renueva para que "hoy" no quede vacío', async () => {
    const almacen = almacenEnMemoria()
    let ahora = AHORA
    const r = new MockRepository({
      almacen,
      semilla: () => crearSemilla(ahora),
      reloj: () => ahora,
    })
    const [primera] = await r.listarSolicitudes()
    await r.crearSolicitud(input())
    expect(await r.listarSolicitudes()).toHaveLength(21)

    // El mismo día se conserva lo que se hizo.
    expect(await r.listarSolicitudes()).toHaveLength(21)

    // Al día siguiente vuelve la semilla fresca.
    ahora = new Date('2026-11-29T15:00:00Z')
    const lista = await r.listarSolicitudes()
    expect(lista).toHaveLength(20)
    expect(lista[0]!.id).toBe(primera!.id)
    expect(lista.some((s) => s.fecha === '2026-11-29' && s.estado === 'en_curso')).toBe(true)
  })
})
