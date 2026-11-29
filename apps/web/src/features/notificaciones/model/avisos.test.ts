import { describe, expect, it } from 'vitest'
import type { Postulacion, Solicitud } from '@fixer/domain'
import { contarAvisosSinLeer, listarAvisosNotificacion } from './avisos'

function solicitud(parcial: Partial<Solicitud> & Pick<Solicitud, 'id' | 'estado'>): Solicitud {
  return {
    codigo: 'FX-0002',
    cliente: { nombre: 'Luis', telefono: '55552222' },
    direccion: 'Zona 4',
    municipioId: 'guatemala',
    servicioId: 'limpieza',
    fecha: '2026-01-20',
    turno: 'tarde',
    zona: null,
    proveedorId: null,
    cotizaciones: [],
    comprobantes: [],
    eventos: [],
    creadaEn: '2026-01-10T10:00:00Z',
    actualizadaEn: '2026-01-10T10:00:00Z',
    ...parcial,
  } as Solicitud
}

function postulacion(parcial: Partial<Postulacion> & Pick<Postulacion, 'id' | 'etapa'>): Postulacion {
  return {
    nombre: 'Rosa',
    telefono: '55553333',
    municipioId: 'mixco',
    referencia: 'PO-260120-EFGH',
    creadaEn: '2026-01-10T10:00:00Z',
    actualizadaEn: '2026-01-10T10:00:00Z',
    notas: [],
    eventos: [],
    ...parcial,
  } as Postulacion
}

describe('listarAvisosNotificacion', () => {
  it('incluye postulaciones nuevas y solicitudes sin cotizar', () => {
    const avisos = listarAvisosNotificacion(
      [solicitud({ id: 's1', estado: 'solicitada' })],
      [postulacion({ id: 'p1', etapa: 'nueva' })],
      '2026-01-20',
    )
    expect(avisos.some((a) => a.tipo === 'postulacion' && a.codigo === 'PO-260120-EFGH')).toBe(true)
    expect(avisos.some((a) => a.tipo === 'solicitud' && a.descripcion.includes('cotizar'))).toBe(true)
  })

  it('marca servicios de hoy', () => {
    const avisos = listarAvisosNotificacion(
      [solicitud({ id: 's1', estado: 'asignada', fecha: '2026-01-20' })],
      [],
      '2026-01-20',
    )
    expect(avisos.some((a) => a.descripcion === 'Servicio hoy')).toBe(true)
  })
})

describe('contarAvisosSinLeer', () => {
  it('excluye ids leídos', () => {
    const avisos = listarAvisosNotificacion([], [postulacion({ id: 'p1', etapa: 'nueva' })], '2026-01-20')
    expect(contarAvisosSinLeer(avisos, new Set())).toBe(avisos.length)
    expect(contarAvisosSinLeer(avisos, new Set([avisos[0]!.id]))).toBe(avisos.length - 1)
  })
})
describe('leerAvisosLeidos (snapshot estable)', () => {
  it('devuelve la misma instancia si localStorage no cambió', async () => {
    const { leerAvisosLeidos, avisosLeidosServidor } = await import('./avisos')
    expect(leerAvisosLeidos()).toBe(leerAvisosLeidos())
    expect(avisosLeidosServidor()).toBe(avisosLeidosServidor())
  })
})
