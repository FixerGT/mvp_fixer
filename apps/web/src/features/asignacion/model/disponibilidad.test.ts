import type { Proveedor, Solicitud } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { disponibilidad, etiquetaDisponibilidad, opcionesAsignacion } from './disponibilidad'

const prov = (id: string, municipios: Proveedor['municipios'], activo = true): Proveedor => ({
  id,
  nombre: id,
  telefono: '55550000',
  municipios,
  activo,
  foto: null,
  identidadVerificadaEn: null,
  reclamosPerdidos: 0,
})
const sol = (id: string, extra: Partial<Solicitud> & { municipioId?: Solicitud['municipioId'] } = {}) => {
  const municipioId = extra.municipioId ?? 'mixco'
  return {
    id,
    codigo: `FX-${id}`,
    estado: 'confirmada',
    municipioId,
    hogarSnapshot: {
      tipo: 'casa',
      habitaciones: 2,
      banos: 1,
      niveles: 1,
      mascotas: false,
      municipioId,
      zona: null,
    },
    fecha: '2026-11-29',
    turno: 'manana',
    proveedorId: null,
    ...extra,
  } as Solicitud
}

const s = sol('6')
const otra = sol('4', { estado: 'asignada', proveedorId: 'rosa', municipioId: 'villa-nueva' })

describe('disponibilidad para asignar', () => {
  it('marca ocupado con el código del choque', () => {
    const d = disponibilidad(prov('rosa', ['mixco', 'villa-nueva']), s, [s, otra])
    expect(d).toEqual({ tipo: 'ocupado', codigo: 'FX-4', solicitudId: '4' })
    expect(etiquetaDisponibilidad(d)).toBe('Ocupado · FX-4')
  })

  it('no choca en otro turno ni con canceladas', () => {
    const p = prov('rosa', ['mixco'])
    expect(disponibilidad(p, s, [{ ...otra, turno: 'tarde' }]).tipo).toBe('disponible')
    expect(disponibilidad(p, s, [{ ...otra, estado: 'cancelada' }]).tipo).toBe('disponible')
  })

  it('fuera de zona e inactivo', () => {
    expect(etiquetaDisponibilidad(disponibilidad(prov('x', ['guatemala']), s, []))).toBe(
      'No atiende Mixco',
    )
    expect(disponibilidad(prov('y', ['mixco'], false), s, []).tipo).toBe('inactivo')
  })

  it('ordena: asignada, disponibles y luego el resto', () => {
    const lista = opcionesAsignacion(
      [prov('zeta', ['guatemala']), prov('rosa', ['mixco']), prov('ana', ['mixco'])],
      { ...s, proveedorId: 'rosa' },
      [],
    )
    expect(lista.map((o) => o.proveedor.id)).toEqual(['rosa', 'ana', 'zeta'])
  })
})
