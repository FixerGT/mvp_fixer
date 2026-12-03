import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import {
  preferenciaDesdeSolicitud,
  preferenciaVigente,
  validarPreferencia,
  type PreferenciaHogar,
} from '../hogar/preferencias'
import { perfilPublico, reputacionDe, textoReputacion } from '../personal/reputacion'
import type { Proveedor, Solicitud } from '../solicitud/tipos'
import { esFavorita, favoritasParaCasa, marcarFavorita, type Favorita } from './favoritas'

const AHORA = '2026-12-01T16:00:00.000Z'

function rosa(over: Partial<Proveedor> = {}): Proveedor {
  return {
    id: 'rosa',
    nombre: 'Rosa Méndez',
    telefono: '55550101',
    municipios: ['guatemala'],
    activo: true,
    foto: null,
    identidadVerificadaEn: '2026-01-01T00:00:00.000Z',
    reclamosPerdidos: 0,
    ...over,
  }
}

/** Solo lo que estas reglas leen de una solicitud. */
function servicio(over: Partial<Solicitud>): Solicitud {
  return {
    id: 's1',
    clienteId: 'c1',
    proveedorId: 'rosa',
    estado: 'cerrada',
    fecha: '2026-11-30',
    evaluacion: null,
    ...over,
  } as Solicitud
}

describe('favoritas', () => {
  const ctx = { solicitudes: [servicio({})], actuales: [] as Favorita[], ahora: AHORA, config: FIXO_CONFIG }

  it('se marca después de un servicio terminado con esa persona', () => {
    const r = marcarFavorita('c1', 'rosa', ctx)
    expect(r).toEqual({ ok: true, valor: { proveedorId: 'rosa', desde: AHORA, solicitudId: 's1' } })
    expect(marcarFavorita('c1', 'carmen', ctx).ok).toBe(false)
    expect(marcarFavorita('otro', 'rosa', ctx).ok).toBe(false)
    const pendiente = { ...ctx, solicitudes: [servicio({ estado: 'asignada' })] }
    expect(marcarFavorita('c1', 'rosa', pendiente).ok).toBe(false)
  })

  it('no repite y respeta el máximo', () => {
    const ya: Favorita = { proveedorId: 'rosa', desde: '2026-11-01T00:00:00.000Z', solicitudId: 's0' }
    expect(marcarFavorita('c1', 'rosa', { ...ctx, actuales: [ya] })).toEqual({ ok: true, valor: ya })
    const una: FixoConfig = { ...FIXO_CONFIG, favoritas: { maximo: 1 } }
    const llena = { ...ctx, config: una, actuales: [{ ...ya, proveedorId: 'ana' }] }
    const r = marcarFavorita('c1', 'rosa', llena)
    expect(!r.ok && r.error.codigo).toBe('LIMITE_FAVORITAS')
    expect(esFavorita([ya], 'rosa')).toBe(true)
    expect(esFavorita([ya], null)).toBe(false)
  })

  it('al pedir, solo ofrece favoritas activas que atienden esa casa', () => {
    const favs: Favorita[] = [
      { proveedorId: 'rosa', desde: AHORA, solicitudId: 's1' },
      { proveedorId: 'marta', desde: AHORA, solicitudId: 's2' },
    ]
    const marta = rosa({ id: 'marta', nombre: 'Marta', municipios: ['villa-nueva'] })
    expect(favoritasParaCasa(favs, [rosa(), marta], 'guatemala').map((p) => p.id)).toEqual(['rosa'])
    expect(favoritasParaCasa(favs, [rosa({ activo: false }), marta], 'guatemala')).toEqual([])
  })
})

describe('reputación', () => {
  it('suma la base de la semilla y las evaluaciones de servicios cerrados', () => {
    const lista = [
      servicio({ evaluacion: { estrellas: 5, comentario: '', creadaEn: AHORA } }),
      servicio({ id: 's2', estado: 'asignada' }),
      servicio({ id: 's3', proveedorId: 'otra', evaluacion: { estrellas: 1, comentario: '', creadaEn: AHORA } }),
    ]
    expect(reputacionDe('rosa', lista, { estrellas: 19, calificaciones: 4, servicios: 6 })).toEqual({
      promedio: 4.8,
      calificaciones: 5,
      serviciosHechos: 7,
    })
    expect(reputacionDe('nadie', [])).toEqual({ promedio: null, calificaciones: 0, serviciosHechos: 0 })
    expect(textoReputacion({ promedio: 4.8, calificaciones: 5, serviciosHechos: 7 })).toBe('4.8 · 7 servicios')
    expect(textoReputacion({ promedio: null, calificaciones: 0, serviciosHechos: 0 })).toBe('Nueva en Fixer')
  })

  it('el perfil público no lleva teléfono ni apellido', () => {
    const p = perfilPublico(rosa(), [])
    expect(p.nombrePila).toBe('Rosa')
    expect(JSON.stringify(p)).not.toMatch(/5555|Méndez|guatemala/)
  })
})

describe('limpieza de siempre por casa', () => {
  const base: PreferenciaHogar = {
    hogarId: 'h1',
    clienteId: 'c1',
    items: [
      { servicioId: 'limpieza-profunda', cantidad: 1 },
      { servicioId: 'extra-horno', cantidad: 1 },
    ],
    turno: 'tarde',
    metodoPago: 'efectivo',
    notas: 'Perro amigable',
    actualizadaEn: AHORA,
  }

  it('se valida contra el catálogo', () => {
    expect(validarPreferencia({ ...base }, SERVICIOS_INICIALES).ok).toBe(true)
    expect(validarPreferencia({ ...base, items: [{ servicioId: 'extra-horno', cantidad: 1 }] }, SERVICIOS_INICIALES).ok).toBe(false)
    expect(validarPreferencia({ ...base, turno: 'noche' }, SERVICIOS_INICIALES).ok).toBe(false)
  })

  it('sale de una solicitud', () => {
    expect(
      preferenciaDesdeSolicitud({ items: base.items, turno: 'tarde', metodoPago: 'efectivo', notas: undefined }),
    ).toEqual({ items: base.items, turno: 'tarde', metodoPago: 'efectivo', notas: '' })
  })

  it('quita extras que ya no están; sin servicio base no prellena', () => {
    const sinHorno = SERVICIOS_INICIALES.map((s) => (s.id === 'extra-horno' ? { ...s, activo: false } : s))
    expect(preferenciaVigente(base, sinHorno)?.items).toEqual([{ servicioId: 'limpieza-profunda', cantidad: 1 }])
    const sinBase = SERVICIOS_INICIALES.map((s) => (s.id === 'limpieza-profunda' ? { ...s, activo: false } : s))
    expect(preferenciaVigente(base, sinBase)).toBeNull()
  })
})
