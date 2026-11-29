import type { Cliente, Direccion, Solicitud } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import {
  direccionesOrdenadas,
  filtrarClientes,
  resumenCliente,
  solicitudesDelCliente,
  textoVerificacion,
} from './clientes'

const LUCIA = { tipo: 'agente' as const, id: 'u-lucia', nombre: 'Lucía Pérez' }

function direccion(id: string, verificada: boolean, activa = true): Direccion {
  return {
    id,
    alias: id,
    municipioId: 'mixco',
    zona: 7,
    direccion: 'x',
    referencias: '',
    inmueble: { tipo: 'casa', habitaciones: 1, banos: 1, niveles: 1, mascotas: false, notas: '' },
    verificacion: verificada
      ? { metodo: 'llamada', nota: '', por: LUCIA, en: '2026-11-28T10:00:00Z' }
      : null,
    creadaEn: '2026-11-01T10:00:00Z',
    activa,
  }
}

const gabriela: Cliente = {
  id: 'c-gabriela',
  nombre: 'Gabriela Castillo',
  telefono: '41230011',
  creadoEn: '2026-11-01T10:00:00Z',
  direcciones: [direccion('Casa', true), direccion('Vieja', true, false), direccion('Mamá', false)],
}
const sofia: Cliente = {
  ...gabriela,
  id: 'c-sofia',
  nombre: 'Sofía Herrera',
  telefono: '30110033',
  direcciones: [],
}

const sol = (id: string, clienteId: string | null, fecha: string) =>
  ({ id, clienteId, fecha, creadaEn: `${fecha}T00:00:00Z` }) as Solicitud

describe('clientes', () => {
  it('resume direcciones a la vista, verificadas y solicitudes', () => {
    const solicitudes = [
      sol('1', 'c-gabriela', '2026-11-20'),
      sol('2', 'c-sofia', '2026-11-21'),
      sol('3', 'c-gabriela', '2026-11-29'),
    ]
    expect(resumenCliente(gabriela, solicitudes)).toEqual({
      direcciones: 2,
      verificadas: 1,
      solicitudes: 2,
    })
  })

  it('busca por nombre sin tildes o por teléfono con espacios', () => {
    expect(filtrarClientes([gabriela, sofia], 'sofia').map((c) => c.id)).toEqual(['c-sofia'])
    expect(filtrarClientes([gabriela, sofia], '4123 00').map((c) => c.id)).toEqual(['c-gabriela'])
    expect(filtrarClientes([gabriela, sofia], '  ')).toHaveLength(2)
  })

  it('solicitudes del cliente, la más reciente primero', () => {
    const solicitudes = [
      sol('1', 'c-gabriela', '2026-11-20'),
      sol('2', null, '2026-11-21'),
      sol('3', 'c-gabriela', '2026-11-29'),
    ]
    expect(solicitudesDelCliente(solicitudes, 'c-gabriela').map((s) => s.id)).toEqual(['3', '1'])
  })

  it('las direcciones quitadas van al final', () => {
    expect(direccionesOrdenadas(gabriela).map((d) => d.id)).toEqual(['Casa', 'Mamá', 'Vieja'])
  })

  it('texto de la verificación', () => {
    expect(textoVerificacion(gabriela.direcciones[0]!.verificacion)).toBe(
      'Verificada · Por llamada',
    )
    expect(textoVerificacion(null)).toBe('Sin verificar')
  })
})
