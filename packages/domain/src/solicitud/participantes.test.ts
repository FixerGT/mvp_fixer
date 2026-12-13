import { describe, expect, it } from 'vitest'
import { participaEnSolicitud, sinDatosDePago, vistaPara, vistaSeguimientoPorEnlace } from './participantes'
import type { Solicitud } from './tipos'
import { verificacionVacia } from './verificacion'

const base = { clienteId: 'c-1', proveedorId: 'p-1' }

describe('participaEnSolicitud', () => {
  it('el cliente dueño, la persona asignada y el equipo participan', () => {
    expect(participaEnSolicitud(base, { tipo: 'cliente', id: 'c-1' })).toBe(true)
    expect(participaEnSolicitud(base, { tipo: 'proveedor', id: 'p-1' })).toBe(true)
    expect(participaEnSolicitud(base, { tipo: 'agente', id: 'u-1' })).toBe(true)
    expect(participaEnSolicitud(base, { tipo: 'admin', id: 'u-2' })).toBe(true)
  })

  it('otro cliente u otra persona no participan', () => {
    expect(participaEnSolicitud(base, { tipo: 'cliente', id: 'c-2' })).toBe(false)
    expect(participaEnSolicitud(base, { tipo: 'proveedor', id: 'p-2' })).toBe(false)
    expect(
      participaEnSolicitud({ ...base, proveedorId: null }, { tipo: 'proveedor', id: 'p-1' }),
    ).toBe(false)
    expect(participaEnSolicitud(base, { tipo: 'sistema', id: 'sistema' })).toBe(false)
  })
})

describe('vistaSeguimientoPorEnlace', () => {
  it('quita ubicaciones y fotos', () => {
    const foto = {
      id: 'f1',
      momento: 'fachada' as const,
      tomadaEn: '2026-11-30T15:00:00.000Z',
      tipoMime: 'image/jpeg' as const,
      miniatura: 'data:image/jpeg;base64,AAAA',
    }
    const ubicacion = { lat: 14.6, lng: -90.5, precisionM: 10, distanciaM: 20 }
    const s = {
      id: 's-1',
      notas: 'Llaves bajo el tapete',
      llamadaCierre: { resultado: 'contestó' },
      disputa: { motivo: 'No quedó bien' },
      verificacion: {
        ...verificacionVacia(),
        llegada: {
          en: '2026-11-30T15:00:00.000Z',
          recibidaEn: '2026-11-30T15:00:00.000Z',
          ubicacion,
          fotoFachada: foto,
          codigo: 'correcto' as const,
          confianza: 'alta' as const,
        },
        fotos: [foto],
        salida: {
          en: '2026-11-30T18:00:00.000Z',
          recibidaEn: '2026-11-30T18:00:00.000Z',
          ubicacion,
          cobroEfectivoCentavos: null,
        },
      },
    } as unknown as Solicitud
    const v = vistaSeguimientoPorEnlace(s)
    expect(v.verificacion.llegada?.ubicacion).toBeNull()
    expect(v.verificacion.llegada?.fotoFachada).toBeNull()
    expect(v.verificacion.salida?.ubicacion).toBeNull()
    expect(v.verificacion.fotos).toEqual([])
    expect(v.notas).toBe('')
    expect(v.llamadaCierre).toBeNull()
    expect(v.disputa).toBeNull()
    expect(JSON.stringify(v)).not.toContain('14.6')
    expect(JSON.stringify(v)).not.toContain('Llaves')
    expect(JSON.stringify(v)).not.toContain('No quedó bien')
  })
})

describe('datos de pago', () => {
  const conPago = {
    pago: {
      estado: 'pagado',
      enlace: { url: 'https://pago.example/x', proveedor: 'manual', referencia: 'r1', creadoEn: 'a', venceEn: 'b' },
      referenciaPasarela: 'ref-secreta',
      reembolsos: [{ montoCentavos: 100, motivo: 'm', en: 'a', referencia: 'r' }],
      montoCentavos: 5000,
    },
  } as unknown as Solicitud

  it('la persona asignada no ve enlace, referencia ni reembolsos', () => {
    const v = vistaPara(conPago, { tipo: 'proveedor' })
    expect(v.pago?.enlace).toBeNull()
    expect(v.pago?.referenciaPasarela).toBeNull()
    expect(v.pago?.reembolsos).toEqual([])
    expect(JSON.stringify(v)).not.toContain('ref-secreta')
  })
  it('el cliente y el equipo sí lo ven', () => {
    expect(vistaPara(conPago, { tipo: 'cliente' }).pago?.referenciaPasarela).toBe('ref-secreta')
    expect(vistaPara(conPago, { tipo: 'admin' }).pago?.enlace?.url).toContain('pago.example')
  })
  it('una solicitud sin pago queda igual', () => {
    const s = {} as Solicitud
    expect(sinDatosDePago(s)).toBe(s)
  })
})
