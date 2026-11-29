import { describe, expect, it } from 'vitest'
import type { Postulacion, Solicitud } from '@fixer/domain'
import {
  contarComprobantesEnRevision,
  contarPostulacionesNuevas,
  contarServiciosHoy,
  contarSinCotizar,
  contadoresNavegacion,
  solicitudRequiereAccion,
} from './contadores'

function solicitud(parcial: Partial<Solicitud> & Pick<Solicitud, 'id' | 'estado'>): Solicitud {
  return {
    codigo: 'FX-0001',
    cliente: { nombre: 'Ana', telefono: '55550000' },
    direccion: 'Zona 10',
    municipioId: 'guatemala',
    servicioId: 'limpieza',
    fecha: '2026-01-15',
    turno: 'manana',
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
    nombre: 'María',
    telefono: '55551111',
    municipioId: 'mixco',
    referencia: 'PO-260115-ABCD',
    creadaEn: '2026-01-10T10:00:00Z',
    actualizadaEn: '2026-01-10T10:00:00Z',
    notas: [],
    eventos: [],
    ...parcial,
  } as Postulacion
}

describe('solicitudRequiereAccion', () => {
  it('marca solicitada como pendiente', () => {
    expect(solicitudRequiereAccion(solicitud({ id: '1', estado: 'solicitada' }))).toBe(true)
  })

  it('marca comprobante en revisión', () => {
    expect(
      solicitudRequiereAccion(
        solicitud({
          id: '2',
          estado: 'confirmada',
          comprobantes: [
            {
              estado: 'en_revision',
              nombreArchivo: 'pago.jpg',
              tipoMime: 'image/jpeg',
              tamanoBytes: 100,
              subidoEn: '2026-01-10T10:00:00Z',
              motivoRechazo: null,
              revisadoPor: null,
              revisadoEn: null,
            },
          ],
        }),
      ),
    ).toBe(true)
  })

  it('no marca cerrada sin pendientes', () => {
    expect(solicitudRequiereAccion(solicitud({ id: '3', estado: 'cerrada' }))).toBe(false)
  })
})

describe('contadoresNavegacion', () => {
  it('suma postulaciones nuevas y solicitudes con acción', () => {
    const solicitudes = [
      solicitud({ id: '1', estado: 'solicitada' }),
      solicitud({ id: '2', estado: 'cerrada' }),
    ]
    const postulaciones = [
      postulacion({ id: 'p1', etapa: 'nueva' }),
      postulacion({ id: 'p2', etapa: 'aprobada' }),
    ]
    const c = contadoresNavegacion(solicitudes, postulaciones, '2026-01-15')
    expect(c.solicitudes).toBe(1)
    expect(c.postulaciones).toBe(1)
    expect(contarSinCotizar(solicitudes)).toBe(1)
    expect(contarPostulacionesNuevas(postulaciones)).toBe(1)
  })

  it('cuenta servicios de hoy en agenda', () => {
    const solicitudes = [
      solicitud({ id: '1', estado: 'asignada', fecha: '2026-01-15' }),
      solicitud({ id: '2', estado: 'en_curso', fecha: '2026-01-15' }),
      solicitud({ id: '3', estado: 'asignada', fecha: '2026-01-16' }),
    ]
    expect(contarServiciosHoy(solicitudes, '2026-01-15')).toBe(2)
    expect(contadoresNavegacion(solicitudes, [], '2026-01-15').agenda).toBe(2)
  })

  it('cuenta comprobantes en revisión', () => {
    const solicitudes = [
      solicitud({
        id: '1',
        estado: 'confirmada',
        comprobantes: [
          {
            estado: 'en_revision',
            nombreArchivo: 'x.jpg',
            tipoMime: 'image/jpeg',
            tamanoBytes: 1,
            subidoEn: '2026-01-10T10:00:00Z',
            motivoRechazo: null,
            revisadoPor: null,
            revisadoEn: null,
          },
        ],
      }),
    ]
    expect(contarComprobantesEnRevision(solicitudes)).toBe(1)
  })
})