import { describe, expect, it } from 'vitest'
import type { Solicitud } from '@fixer/domain'
import { buscar, type FiltrosBusqueda } from './buscar'

const solicitud = {
  id: 's1',
  codigo: 'FX-0001',
  cliente: { nombre: 'María López', telefono: '55550001' },
  direccion: 'Zona 10',
  estado: 'solicitada',
  fecha: '2026-11-28',
} as Solicitud

const filtrosBase = (texto: string): FiltrosBusqueda => ({
  texto,
  tipos: new Set(['solicitud']),
  estados: new Set(),
  rango: 'cualquiera',
  hoy: '2026-11-28',
})

describe('buscar', () => {
  it('ignora acentos y mayúsculas', () => {
    const r = buscar(filtrosBase('maria'), {
      solicitudes: [solicitud],
      proveedores: [],
      postulaciones: [],
      paginas: [],
      ayuda: [],
    })
    expect(r).toHaveLength(1)
  })

  it('filtra por rango de fecha', () => {
    const r = buscar(
      { ...filtrosBase('FX'), tipos: new Set(['solicitud']), estados: new Set(), rango: 'hoy', hoy: '2026-11-28' },
      {
        solicitudes: [solicitud, { ...solicitud, id: 's2', codigo: 'FX-0002', fecha: '2026-10-01' }],
        proveedores: [],
        postulaciones: [],
        paginas: [],
        ayuda: [],
      },
    )
    expect(r).toHaveLength(1)
    expect(r[0]!.id).toBe('sol-s1')
  })
})