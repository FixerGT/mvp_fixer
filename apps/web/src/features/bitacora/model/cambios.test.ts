import { describe, expect, it } from 'vitest'
import { cambiosLegibles, etiquetaAccion, etiquetaActor } from './cambios'

const n = {
  proveedores: { 'p-rosa': 'Rosa Méndez' },
  servicios: { 'limpieza-basica': 'Limpieza básica' },
}
const cot = (version: number, q: number, vigente: boolean, aceptadaEn: string | null = null) => ({
  version,
  montoCentavos: q * 100,
  detalle: '',
  vigente,
  aceptadaEn,
})

describe('bitácora legible', () => {
  it('traduce estado, cotización y proveedor', () => {
    const c = cambiosLegibles(
      {
        antes: { estado: 'cotizada', cotizaciones: [cot(1, 300, true)], proveedorId: null },
        despues: {
          estado: 'confirmada',
          cotizaciones: [cot(1, 300, true, 'x')],
          proveedorId: 'p-rosa',
        },
      },
      n,
    )
    expect(c).toEqual([
      { campo: 'Estado', antes: 'Cotizada', despues: 'Confirmada' },
      { campo: 'Cotización', antes: 'v1 · Q 300.00', despues: 'v1 · Q 300.00 · aceptada' },
      { campo: 'Persona asignada', antes: 'Sin asignar', despues: 'Rosa Méndez' },
    ])
  })

  it('muestra el motivo del comprobante rechazado', () => {
    const comp = (estado: string, motivoRechazo: string | null) => [
      { nombreArchivo: 'boleta.jpg', estado, motivoRechazo },
    ]
    const [c] = cambiosLegibles(
      {
        antes: { comprobantes: comp('en_revision', null) },
        despues: { comprobantes: comp('rechazado', 'Ilegible') },
      },
      n,
    )
    expect(c).toEqual({
      campo: 'Comprobante',
      antes: 'boleta.jpg · En revisión',
      despues: 'boleta.jpg · Rechazado (Ilegible)',
    })
  })

  it('al crear, omite campos técnicos y vacíos', () => {
    const c = cambiosLegibles(
      {
        antes: null,
        despues: {
          id: 'x',
          token: 't',
          codigo: 'FX-0001',
          servicioId: 'limpieza-basica',
          cotizaciones: [],
          zona: null,
        },
      },
      n,
    )
    expect(c).toEqual([
      { campo: 'Código', antes: null, despues: 'FX-0001' },
      { campo: 'Servicio', antes: null, despues: 'Limpieza básica' },
    ])
  })

  it('precio vacío es pendiente de FIXO', () => {
    const [c] = cambiosLegibles(
      { antes: { precioDesdeCentavos: null }, despues: { precioDesdeCentavos: 25000 } },
      n,
    )
    expect(c).toEqual({ campo: 'Precio desde', antes: 'Pendiente de FIXO', despues: 'Q 250.00' })
  })

  it('lo que antes estaba vacío se lee en palabras', () => {
    const [c] = cambiosLegibles(
      {
        antes: { llamadaCierre: null },
        despues: { llamadaCierre: { resultado: 'no_contesta', nota: '' } },
      },
      n,
    )
    expect(c).toEqual({ campo: 'Llamada de cierre', antes: 'Sin llamada', despues: 'No contesta' })
  })

  it('el personal se nombra con su rol, también en la llegada y al finalizar', () => {
    const rosa = { tipo: 'personal' as const, id: 'p-rosa', nombre: 'Rosa Méndez' }
    expect(etiquetaActor(rosa)).toBe('Rosa Méndez · Personal')
    const [fin] = cambiosLegibles(
      { antes: { finalizadaPor: null }, despues: { finalizadaPor: rosa } },
      n,
    )
    expect(fin).toEqual({ campo: 'Finalizado por', antes: '—', despues: 'Rosa Méndez · Personal' })
    const pendiente = {
      qrToken: '••••',
      pin: '••••',
      bloqueada: false,
      metodo: null,
      registradaEn: null,
      registradaPor: null,
      motivoManual: null,
    }
    const [llegada] = cambiosLegibles(
      {
        antes: { llegada: { ...pendiente, intentosFallidos: 1 } },
        despues: {
          llegada: {
            ...pendiente,
            intentosFallidos: 1,
            metodo: 'qr',
            registradaEn: '2026-11-29T14:07:00Z',
            registradaPor: rosa,
          },
        },
      },
      n,
    )
    expect(llegada?.antes).toBe('Pendiente · 1 intento fallido')
    expect(llegada?.despues).toMatch(/^Con QR · .+ · Rosa Méndez · Personal$/)
    expect(JSON.stringify(llegada)).not.toContain('••••')
  })

  it('nombra acciones y personas', () => {
    expect(etiquetaAccion({ accion: 'rechazar_comprobante', entidad: 'solicitud' })).toBe(
      'Rechazó el comprobante',
    )
    expect(etiquetaAccion({ accion: 'editar', entidad: 'proveedor' })).toBe('Editó un proveedor')
    expect(etiquetaActor({ tipo: 'agente', id: 'u', nombre: 'Lucía Pérez' })).toBe(
      'Lucía Pérez · Agente',
    )
  })
})
