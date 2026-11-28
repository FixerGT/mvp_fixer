import type { EventoBitacora } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { filtrarEventos } from './filtro'

const ev = (id: string, entidad: EventoBitacora['entidad'], accion: string, nombre: string) =>
  ({
    id,
    entidad,
    accion,
    entidadId: id,
    actor: { tipo: 'agente', id: 'u', nombre },
    en: '',
    antes: null,
    despues: null,
  }) as EventoBitacora

const eventos = [
  ev('sol-1', 'solicitud', 'cotizar', 'Lucía Pérez'),
  ev('p-rosa', 'proveedor', 'editar', 'Andrea Ramírez'),
]
const nombre = (e: EventoBitacora) => (e.entidad === 'solicitud' ? 'FX-0001' : 'Rosa Méndez')

describe('filtro de bitácora', () => {
  it('filtra por tipo de entidad', () => {
    expect(filtrarEventos(eventos, { entidad: 'proveedor', texto: '' }, nombre)).toHaveLength(1)
    expect(filtrarEventos(eventos, { entidad: 'todas', texto: '' }, nombre)).toHaveLength(2)
  })

  it('busca por quién, qué y entidad, sin importar tildes', () => {
    expect(filtrarEventos(eventos, { entidad: 'todas', texto: 'lucia' }, nombre)).toHaveLength(1)
    expect(filtrarEventos(eventos, { entidad: 'todas', texto: 'fx-0001' }, nombre)).toHaveLength(1)
    expect(filtrarEventos(eventos, { entidad: 'todas', texto: 'mendez' }, nombre)).toHaveLength(1)
    expect(filtrarEventos(eventos, { entidad: 'todas', texto: 'cotización' }, nombre)).toHaveLength(
      1,
    )
  })
})
