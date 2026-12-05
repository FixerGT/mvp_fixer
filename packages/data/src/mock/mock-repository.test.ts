import { describe, expect, it } from 'vitest'
import type { Actor, NuevaSolicitudInput } from '@fixer/domain'
import { almacenEnMemoria } from './almacen'
import { crearClientePorCodigo } from './fixtures/cliente-por-codigo'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
const admin: Actor = { tipo: 'admin', id: 'u-andrea', nombre: 'Andrea Ramírez' }

const AHORA = '2026-11-28T15:00:00.000Z'

function repo() {
  return new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => crearSemilla(),
    reloj: () => AHORA,
  })
}

async function clienteConHogar(r: MockRepository) {
  const res = await crearClientePorCodigo(r, {
    nombre: 'Ana Morales',
    telefono: '55551234',
    primerHogar: {
      alias: 'Casa',
      tipo: 'casa',
      habitaciones: 2,
      banos: 1,
      niveles: 1,
      mascotas: false,
      ubicacion: { municipioId: 'mixco', zona: 7 },
      privado: {
        direccion: '5a avenida 10-20',
        referencias: '',
        acceso: { tipo: 'directo', instrucciones: '' },
        coordenadas: null,
        personasDeConfianza: [],
      },
    },
  })
  if (!res.ok) throw new Error('no cuenta')
  const actor: Actor = { tipo: 'cliente', id: res.valor.id, nombre: res.valor.nombre }
  const [hogar] = await r.listarHogares(res.valor.id)
  return { actor, hogar: hogar!, clienteId: res.valor.id }
}

const input = (hogarId: string): NuevaSolicitudInput => ({
  idempotencyKey: '0b9d2a52-3c1e-4f0a-8d7b-6e5f4a3b2c1d',
  hogarId,
  items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
  fecha: '2026-12-05',
  turno: 'tarde',
  metodoPago: 'transferencia',
  aceptaPrivacidad: true,
})

describe('MockRepository', () => {
  it('la semilla por defecto no trae solicitudes', async () => {
    const r = repo()
    expect(await r.listarSolicitudes()).toHaveLength(0)
  })

  it('repetir el envío no duplica la solicitud', async () => {
    const r = repo()
    const { actor, hogar } = await clienteConHogar(r)
    const a = await r.crearSolicitud(input(hogar.id), actor)
    const b = await r.crearSolicitud(input(hogar.id), actor)
    expect(a.ok && b.ok).toBe(true)
    if (a.ok && b.ok) expect(a.valor.id).toBe(b.valor.id)
    expect(await r.listarSolicitudes()).toHaveLength(1)
  })

  it('valida ítems del carrito', async () => {
    const r = repo()
    const { actor, hogar } = await clienteConHogar(r)
    const res = await r.crearSolicitud(
      { ...input(hogar.id), items: [{ servicioId: 'limpieza-basica', cantidad: 1 }, { servicioId: 'limpieza-profunda', cantidad: 1 }] },
      actor,
    )
    expect(res.ok).toBe(false)
  })

  it('una acción rechazada no cambia nada ni escribe bitácora', async () => {
    const r = repo()
    const { actor, hogar } = await clienteConHogar(r)
    const creada = await r.crearSolicitud(input(hogar.id), actor)
    if (!creada.ok) throw new Error('no solicitud')
    const antes = await r.bitacora()
    const res = await r.ejecutar(creada.valor.id, { tipo: 'asignar', proveedorId: 'p-rosa' }, agente)
    expect(res.ok).toBe(false)
    expect(await r.bitacora()).toHaveLength(antes.length)
  })

  it('cada cambio queda en la bitácora con antes y después', async () => {
    const r = repo()
    const { actor, hogar } = await clienteConHogar(r)
    const creada = await r.crearSolicitud(input(hogar.id), actor)
    if (!creada.ok) throw new Error('no solicitud')
    await r.ejecutar(creada.valor.id, { tipo: 'cotizar', montoCentavos: 30000, detalle: 'Básica' }, agente)
    const [ultimo] = await r.bitacora()
    expect(ultimo).toMatchObject({ accion: 'cotizar', entidadId: creada.valor.id, actor: agente })
    expect(ultimo!.antes).toMatchObject({ estado: 'solicitada' })
  })

  it('solo un admin cambia el catálogo', async () => {
    const r = repo()
    const [p] = await r.listarProveedores()
    expect((await r.guardarProveedor({ ...p!, activo: false }, agente)).ok).toBe(false)
    expect((await r.guardarProveedor({ ...p!, activo: false }, admin)).ok).toBe(true)
  })
})