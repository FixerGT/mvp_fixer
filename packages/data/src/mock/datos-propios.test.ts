import { describe, expect, it } from 'vitest'
import { MockRepository } from './mock-repository'
import { almacenEnMemoria, crearSemilla } from '../index'

function repo() {
  return new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => crearSemilla(),
    reloj: () => '2026-12-06T15:00:00.000Z',
  })
}

describe('mis datos en la demo', () => {
  it('Rosa cambia su nombre y no puede usar el teléfono de Marta', async () => {
    const r = repo()
    const rosa = { tipo: 'proveedor' as const, id: 'p-rosa', nombre: 'Rosa Méndez' }
    const antes = await r.obtenerMisDatos(rosa)
    expect(antes?.tipo).toBe('proveedor')
    const ok = await r.guardarMisDatos(
      { tipo: 'proveedor', nombre: 'Rosa López', telefono: '55550101', municipios: ['mixco'] },
      rosa,
    )
    expect(ok.ok && ok.valor).toMatchObject({ nombre: 'Rosa López', telefono: '55550101' })
    const ocupado = await r.guardarMisDatos(
      { tipo: 'proveedor', nombre: 'Rosa López', telefono: '55550102', municipios: ['mixco'] },
      { ...rosa, nombre: 'Rosa López' },
    )
    expect(!ocupado.ok && ocupado.error.codigo).toBe('DATOS_INVALIDOS')
  })

  it('Lucía cambia su nombre y sigue siendo agente', async () => {
    const r = repo()
    const lucia = { tipo: 'agente' as const, id: 'u-lucia', nombre: 'Lucía Pérez' }
    const ok = await r.guardarMisDatos({ tipo: 'equipo', nombre: 'Lucía Gómez' }, lucia)
    expect(ok.ok && ok.valor).toMatchObject({ tipo: 'equipo', nombre: 'Lucía Gómez', rol: 'agente' })
  })
})
