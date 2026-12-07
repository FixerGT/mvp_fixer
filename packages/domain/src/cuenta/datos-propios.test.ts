import { describe, expect, it } from 'vitest'
import type { Cliente } from '../hogar/tipos'
import type { Actor, Proveedor, UsuarioInterno } from '../solicitud/tipos'
import { actualizarDatosProveedor, actualizarNombreCliente, actualizarNombreEquipo } from './datos-propios'

const AHORA = '2026-12-06T15:00:00.000Z'

const rosa: Proveedor = {
  id: 'p-rosa',
  nombre: 'Rosa Méndez',
  telefono: '55550101',
  municipios: ['mixco'],
  activo: true,
  foto: null,
  identidadVerificadaEn: null,
  reclamosPerdidos: 0,
}

const yo: Actor = { tipo: 'proveedor', id: 'p-rosa', nombre: 'Rosa Méndez' }

describe('datos propios', () => {
  it('la persona cambia su nombre, su teléfono y sus municipios', () => {
    const r = actualizarDatosProveedor(
      rosa,
      { nombre: 'Rosa López', telefono: '5555 0109', municipios: ['mixco', 'mixco', 'guatemala'] },
      { actor: yo, ahora: AHORA },
    )
    expect(r.ok && r.valor.valor).toMatchObject({
      nombre: 'Rosa López',
      telefono: '55550109',
      municipios: ['mixco', 'guatemala'],
      activo: true,
    })
    expect(r.ok && r.valor.evento?.entidad).toBe('proveedor')
  })

  it('otra persona no puede cambiarla', () => {
    const r = actualizarDatosProveedor(rosa, { nombre: 'Otra', telefono: '55550101', municipios: ['mixco'] }, {
      actor: { tipo: 'admin', id: 'u-andrea', nombre: 'Andrea' },
      ahora: AHORA,
    })
    expect(!r.ok && r.error.codigo).toBe('SIN_PERMISO')
  })

  it('sin cambios no escribe en la bitácora', () => {
    const r = actualizarDatosProveedor(
      rosa,
      { nombre: 'Rosa Méndez', telefono: '55550101', municipios: ['mixco'] },
      { actor: yo, ahora: AHORA },
    )
    expect(r.ok && r.valor.evento).toBeNull()
  })

  it('el cliente solo cambia su nombre', () => {
    const cliente: Cliente = { id: 'c1', nombre: 'Ana López', telefono: '55551234', correo: null }
    const r = actualizarNombreCliente(cliente, { nombre: 'Ana Pérez' }, {
      actor: { tipo: 'cliente', id: 'c1', nombre: 'Ana López' },
      ahora: AHORA,
    })
    expect(r.ok && r.valor.valor.nombre).toBe('Ana Pérez')
    expect(r.ok && r.valor.valor.telefono).toBe('55551234')
  })

  it('quien está en el equipo cambia su nombre y no su rol', () => {
    const lucia: UsuarioInterno = {
      id: 'u-lucia',
      nombre: 'Lucía Pérez',
      telefono: '55550202',
      rol: 'agente',
      activo: true,
    }
    const r = actualizarNombreEquipo(lucia, { nombre: 'Lucía Gómez' }, {
      actor: { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' },
      ahora: AHORA,
    })
    expect(r.ok && r.valor.valor).toMatchObject({ nombre: 'Lucía Gómez', rol: 'agente', telefono: '55550202' })
    const ajena = actualizarNombreEquipo(lucia, { nombre: 'Otra' }, {
      actor: { tipo: 'admin', id: 'u-andrea', nombre: 'Andrea' },
      ahora: AHORA,
    })
    expect(!ajena.ok && ajena.error.codigo).toBe('SIN_PERMISO')
  })
})
