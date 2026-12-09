import { PROVEEDORES_DEMO } from '@fixer/data'
import { crearSolicitud, elegibleParaAsignar, type Actor, type Solicitud } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { sugerenciasLocales, textoPuntaje } from './sugerencias'

const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }

function solicitud(fecha: string): Solicitud {
  return crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'express', cantidad: 1 }],
      fecha,
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    { id: 's1', codigo: 'FX-0001', token: 't' },
    {
      actor: cliente,
      ahora: '2026-11-28T16:00:00.000Z',
      clienteId: 'c1',
      hogarSnapshot: {
        tipo: 'casa',
        habitaciones: 2,
        banos: 1,
        niveles: 1,
        mascotas: false,
        municipioId: 'mixco',
        zona: 7,
      },
    },
  ).solicitud
}

describe('sugerencias de respaldo', () => {
  it('usa el cálculo del dominio: quien atiende Mixco primero, el resto con su motivo', () => {
    const lista = sugerenciasLocales(solicitud('2026-11-30'), PROVEEDORES_DEMO, [])
    expect(lista.filter((x) => x.apta).map((x) => x.proveedorId).sort()).toEqual(['p-julia', 'p-prueba', 'p-rosa'])
    expect(lista.at(-1)?.motivos.some((m) => m.efecto === 'impide')).toBe(true)
  })

  it('el domingo nadie trabaja, pero se puede asignar igual a quien atiende la zona', () => {
    const lista = sugerenciasLocales(solicitud('2026-11-29'), PROVEEDORES_DEMO, [])
    expect(lista.some((x) => x.apta)).toBe(false)
    expect(lista.filter(elegibleParaAsignar).map((x) => x.proveedorId).sort()).toEqual(['p-julia', 'p-prueba', 'p-rosa'])
  })

  it('puntaje legible', () => {
    expect(textoPuntaje(98)).toBe('98 pts')
    expect(textoPuntaje(1)).toBe('1 pt')
    expect(textoPuntaje(48.5)).toBe('48.5 pts')
  })
})
