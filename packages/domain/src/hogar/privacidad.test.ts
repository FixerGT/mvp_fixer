import { describe, expect, it } from 'vitest'
import { verificacionVacia } from '../solicitud/verificacion'
import type { Solicitud } from '../solicitud/tipos'
import { inicioDelDiaAnterior, sumarHoras } from '../util/tiempo'
import type { Hogar } from './tipos'
import { vistaHogar } from './privacidad'

const hogarBase = (): Hogar => ({
  id: 'h1',
  clienteId: 'c1',
  alias: 'Casa',
  tipo: 'casa',
  habitaciones: 3,
  banos: 2,
  niveles: 1,
  mascotas: false,
  ubicacion: { municipioId: 'guatemala', zona: 10 },
  privado: {
    direccion: '10 calle 5-20',
    referencias: 'Portón verde',
    acceso: { tipo: 'directo', instrucciones: 'Tocar timbre' },
    coordenadas: { lat: 14.61, lng: -90.52 },
    personasDeConfianza: [],
  },
  archivada: false,
  creadaEn: '2026-01-01T00:00:00.000Z',
  actualizadaEn: '2026-01-01T00:00:00.000Z',
})

function solicitud(over: Partial<Solicitud> = {}): Solicitud {
  return {
    id: 's1',
    codigo: 'FX-1',
    token: 't',
    creadaEn: '2026-01-01T00:00:00.000Z',
    actualizadaEn: '2026-01-01T00:00:00.000Z',
    estado: 'asignada',
    clienteId: 'c1',
    hogarId: 'h1',
    hogarSnapshot: {
      tipo: 'casa',
      habitaciones: 3,
      banos: 2,
      niveles: 1,
      mascotas: false,
      municipioId: 'guatemala',
      zona: 10,
    },
    items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
    metodoPago: 'transferencia',
    fecha: '2026-12-10',
    turno: 'manana',
    privacidadAceptadaEn: '2026-01-01T00:00:00.000Z',
    proveedorId: 'p1',
    cotizaciones: [],
    comprobantes: [],
    llamadaCierre: null,
    verificacion: verificacionVacia('1234'),
    disputa: null,
    evaluacion: null,
    cancelacion: null,
    historial: [],
    ...over,
  }
}

describe('vistaHogar', () => {
  const h = hogarBase()

  it('el cliente dueño ve todo, incluidas las coordenadas', () => {
    const v = vistaHogar(h, null, { tipo: 'cliente', id: 'c1' }, '2026-12-09T12:00:00.000Z')
    expect(v.privado?.direccion).toBe(h.privado.direccion)
    expect(v.privado && 'coordenadas' in v.privado && v.privado.coordenadas).toEqual(h.privado.coordenadas)
  })

  it('el agente ve la dirección y el pin del mapa', () => {
    const v = vistaHogar(h, solicitud(), { tipo: 'agente', id: 'a1' }, '2026-12-09T12:00:00.000Z')
    expect(v.privado?.direccion).toBe(h.privado.direccion)
    expect(v.privado?.coordenadas).toEqual(h.privado.coordenadas)
  })

  it('el admin ve la dirección y el pin del mapa, también sin solicitud', () => {
    const v = vistaHogar(h, null, { tipo: 'admin', id: 'u1' }, '2026-12-09T12:00:00.000Z')
    expect(v.privado?.direccion).toBe(h.privado.direccion)
    expect(v.privado?.coordenadas).toEqual(h.privado.coordenadas)
  })

  it('el proveedor asignado ve dirección y pin desde el día anterior al servicio', () => {
    const s = solicitud({ estado: 'asignada', proveedorId: 'p1' })
    const ahora = inicioDelDiaAnterior(s.fecha)
    const v = vistaHogar(h, s, { tipo: 'proveedor', id: 'p1' }, ahora)
    expect(v.privado?.direccion).toBe(h.privado.direccion)
    expect(v.privado?.coordenadas).toEqual(h.privado.coordenadas)
  })

  it('antes de eso el proveedor ve solo municipio y zona: ni dirección ni pin', () => {
    const s = solicitud({ estado: 'asignada', proveedorId: 'p1' })
    const v = vistaHogar(h, s, { tipo: 'proveedor', id: 'p1' }, sumarHoras(inicioDelDiaAnterior(s.fecha), -0.5))
    expect(v.privado).toBeNull()
    expect(v.ubicacion).toEqual({ municipioId: 'guatemala', zona: 10 })
    expect(JSON.stringify(v)).not.toContain('14.61')
  })

  it('el proveedor deja de ver el pin 2 h después de terminar', () => {
    const salidaEn = '2026-12-10T18:00:00.000Z'
    const s = solicitud({
      estado: 'finalizada',
      verificacion: {
        ...verificacionVacia(),
        salida: { en: salidaEn, recibidaEn: salidaEn, ubicacion: null, cobroEfectivoCentavos: null },
      },
    })
    const v = vistaHogar(h, s, { tipo: 'proveedor', id: 'p1' }, sumarHoras(salidaEn, 2.1))
    expect(v.privado).toBeNull()
  })

  it('el proveedor no ve el pin con una solicitud de otra casa', () => {
    const s = solicitud({ estado: 'asignada', proveedorId: 'p1', hogarId: 'h-otra' })
    const v = vistaHogar(h, s, { tipo: 'proveedor', id: 'p1' }, inicioDelDiaAnterior(s.fecha))
    expect(v.privado).toBeNull()
  })

  it('un servicio cancelado o en reclamo no le muestra el pin al proveedor', () => {
    for (const estado of ['cancelada', 'en_disputa', 'cerrada'] as const) {
      const s = solicitud({ estado, proveedorId: 'p1' })
      expect(vistaHogar(h, s, { tipo: 'proveedor', id: 'p1' }, inicioDelDiaAnterior(s.fecha)).privado).toBeNull()
    }
  })

  it('el proveedor asignado en finalizada ve privado hasta 2 h después de la salida', () => {
    const salidaEn = '2026-12-10T18:00:00.000Z'
    const s = solicitud({
      estado: 'finalizada',
      verificacion: {
        ...verificacionVacia(),
        salida: { en: salidaEn, recibidaEn: salidaEn, ubicacion: null, cobroEfectivoCentavos: null },
      },
    })
    const dentro = sumarHoras(salidaEn, 1)
    const v = vistaHogar(h, s, { tipo: 'proveedor', id: 'p1' }, dentro)
    expect(v.privado?.direccion).toBe(h.privado.direccion)
  })

  it('el proveedor asignado no ve privado antes del día anterior', () => {
    const s = solicitud({ estado: 'asignada' })
    const antes = sumarHoras(inicioDelDiaAnterior(s.fecha), -1)
    const v = vistaHogar(h, s, { tipo: 'proveedor', id: 'p1' }, antes)
    expect(v.privado).toBeNull()
  })

  it('otro proveedor nunca ve privado', () => {
    const s = solicitud({ estado: 'en_curso', proveedorId: 'p1' })
    const ahora = inicioDelDiaAnterior(s.fecha)
    const v = vistaHogar(h, s, { tipo: 'proveedor', id: 'p-otro' }, ahora)
    expect(v.privado).toBeNull()
  })
})