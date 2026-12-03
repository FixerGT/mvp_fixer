import { describe, expect, it } from 'vitest'
import type { Evaluacion, Solicitud } from '../solicitud/tipos'
import { comentariosRecientes } from './comentarios'

function cerrada(id: string, ev: Partial<Evaluacion> | null, over: Partial<Solicitud> = {}): Solicitud {
  return {
    id,
    clienteId: 'c1',
    proveedorId: 'p1',
    estado: 'cerrada',
    hogarSnapshot: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, municipioId: 'mixco', zona: 7 },
    evaluacion: ev ? { estrellas: 5, comentario: '', creadaEn: '2026-12-01T10:00:00.000Z', ...ev } : null,
    ...over,
  } as Solicitud
}

const nombres: Record<string, string> = { c1: 'Gabriela Castillo López', c2: 'Pedro Ajú' }

describe('comentarios que ve el personal', () => {
  it('solo los propios con texto, del más nuevo al más viejo y hasta el máximo', () => {
    const lista = [
      cerrada('1', { comentario: 'Muy puntual', creadaEn: '2026-11-01T10:00:00.000Z', etiquetas: ['Puntual'] }),
      cerrada('2', { comentario: '  Todo brillante  ', creadaEn: '2026-12-01T10:00:00.000Z', estrellas: 4 }, { clienteId: 'c2' }),
      cerrada('3', { comentario: '' }), // sin texto
      cerrada('4', { comentario: 'De otra persona' }, { proveedorId: 'p2' }),
      cerrada('5', { comentario: 'Todavía con reclamo' }, { estado: 'en_disputa' }),
      cerrada('6', null),
    ]
    const r = comentariosRecientes('p1', lista, (id) => nombres[id], 5)
    expect(r).toEqual([
      { estrellas: 4, comentario: 'Todo brillante', etiquetas: [], en: '2026-12-01T10:00:00.000Z', cliente: 'Pedro', municipioId: 'mixco' },
      {
        estrellas: 5,
        comentario: 'Muy puntual',
        etiquetas: ['Puntual'],
        en: '2026-11-01T10:00:00.000Z',
        cliente: 'Gabriela',
        municipioId: 'mixco',
      },
    ])
    expect(comentariosRecientes('p1', lista, (id) => nombres[id], 1)).toHaveLength(1)
  })

  it('nunca muestra el nombre completo ni contactos escritos en el comentario', () => {
    const lista = [cerrada('1', { comentario: 'Excelente, escríbanme al 5555-1234' })]
    const [c] = comentariosRecientes('p1', lista, () => 'Gabriela Castillo', 5)
    expect(c!.cliente).toBe('Gabriela')
    expect(c!.comentario).not.toContain('5555')
    expect(JSON.stringify(c)).not.toContain('Castillo')
    expect(comentariosRecientes('p1', lista, () => null, 5)[0]!.cliente).toBeNull()
  })
})
