import { describe, expect, it } from 'vitest'
import type { Actor, Propiedad } from '@fixer/domain'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

const AHORA = new Date('2026-11-28T15:00:00Z')

const clienteActor: Actor = { tipo: 'cliente', id: 'cli-gabriela', nombre: 'Gabriela Castillo' }

function repo() {
  return new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => crearSemilla(AHORA),
    reloj: () => AHORA,
  })
}

describe('Mi hogar (mock)', () => {
  it('semilla con 4 clientes y propiedades ligadas a teléfonos de solicitudes', async () => {
    const r = repo()
    const clientes = await r.listarClientes()
    expect(clientes).toHaveLength(4)
    expect(clientes.map((c) => c.telefono).sort()).toEqual(['30220033', '33450066', '41230011', '52340022'])
    const props = await r.listarPropiedades('cli-gabriela')
    expect(props.length).toBeGreaterThanOrEqual(1)
    expect(props[0]!.clienteId).toBe('cli-gabriela')
  })

  it('cada propiedad conserva su dirección, no la de otra solicitud del mismo cliente', async () => {
    const r = repo()
    const props = await r.listarPropiedades('cli-gabriela')
    const terraza = props.find((p) => p.id === 'prop-gabriela-terraza')
    const casa = props.find((p) => p.id === 'prop-gabriela-casa')
    expect(terraza?.direccion).toContain('Acrópolis')
    expect(casa?.direccion).toContain('Vista Hermosa')
    expect(terraza?.direccion).not.toContain('Torre Sol, apto 803')
  })

  it('cliente por defecto: 1 activa y al menos 2 en historial', async () => {
    const r = repo()
    const lista = await r.listarSolicitudesDeCliente('cli-gabriela')
    const activas = lista.filter((s) =>
      ['solicitada', 'cotizada', 'confirmada', 'asignada', 'en_curso', 'finalizada'].includes(s.estado),
    )
    const historial = lista.filter((s) => s.estado === 'cerrada' || s.estado === 'cancelada')
    expect(activas.length).toBeGreaterThanOrEqual(1)
    expect(historial.length).toBeGreaterThanOrEqual(2)
    expect(historial.some((s) => s.evaluacion != null)).toBe(true)
  })

  it('listarSolicitudesDeCliente por teléfono, más reciente primero', async () => {
    const r = repo()
    const lista = await r.listarSolicitudesDeCliente('cli-gabriela')
    expect(lista.length).toBeGreaterThan(0)
    expect(lista[0]!.cliente.telefono).toBe('41230011')
    for (let i = 1; i < lista.length; i++) {
      expect(lista[i - 1]!.creadaEn >= lista[i]!.creadaEn).toBe(true)
    }
  })

  it('guardarPropiedad valida y escribe bitácora', async () => {
    const r = repo()
    const [p] = await r.listarPropiedades('cli-luis')
    const actualizada: Propiedad = {
      ...p!,
      alias: 'Casa celeste actualizada',
      inmueble: { ...p!.inmueble, habitaciones: 3 },
    }
    const res = await r.guardarPropiedad(actualizada, clienteActor)
    expect(res.ok).toBe(false)

    const comoCliente: Actor = { tipo: 'cliente', id: 'cli-luis', nombre: 'Luis Fernando Ortiz' }
    const ok = await r.guardarPropiedad(actualizada, comoCliente)
    expect(ok.ok).toBe(true)
    const bit = await r.bitacora({ entidadId: p!.id })
    expect(bit.some((e) => e.entidad === 'propiedad')).toBe(true)
  })
})