import type { Actor, Hogar } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { crearClientePorCodigo } from './fixtures/cliente-por-codigo'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

const AHORA = '2026-11-28T15:00:00.000Z'

function repo() {
  return new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => crearSemilla(),
    reloj: () => AHORA,
  })
}

describe('hogar (mock)', () => {
  it('guardarHogar valida y escribe bitácora', async () => {
    const r = repo()
    const cuenta = await crearClientePorCodigo(r, {
      nombre: 'Luis',
      telefono: '55661234',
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
    if (!cuenta.ok) throw new Error('no cuenta')
    const [h] = await r.listarHogares(cuenta.valor.id)
    const clienteActor: Actor = { tipo: 'cliente', id: cuenta.valor.id, nombre: cuenta.valor.nombre }
    const actualizada: Hogar = { ...h!, alias: 'Mi casa' }
    const res = await r.guardarHogar(actualizada, clienteActor)
    expect(res.ok).toBe(true)
    const comoCliente: Actor = { tipo: 'cliente', id: cuenta.valor.id, nombre: 'Luis' }
    const ok = await r.guardarHogar(actualizada, comoCliente)
    expect(ok.ok).toBe(true)
    const bit = await r.bitacora({ entidadId: h!.id })
    expect(bit.some((e) => e.entidad === 'hogar')).toBe(true)
  })
})