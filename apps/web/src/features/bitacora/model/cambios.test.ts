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

  it('nombra acciones y personas', () => {
    expect(etiquetaAccion({ accion: 'rechazar_comprobante', entidad: 'solicitud' })).toBe(
      'Rechazó el comprobante',
    )
    expect(etiquetaAccion({ accion: 'editar', entidad: 'proveedor' })).toBe('Editó a alguien del personal')
    expect(etiquetaActor({ tipo: 'agente', id: 'u', nombre: 'Lucía Pérez' })).toBe(
      'Lucía Pérez · Agente',
    )
    expect(etiquetaActor({ tipo: 'cliente', id: 'c', nombre: 'Gabriela López' })).toBe(
      'Gabriela López · Cliente',
    )
    expect(etiquetaActor({ tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' })).toBe('Cliente')
  })

  it('la llegada y la verificación se leen sin mostrar el código', () => {
    const c = cambiosLegibles(
      {
        antes: { verificacion: { codigoLlegada: '', qrToken: '', intentosFallidos: 0, fotos: [] } },
        despues: {
          verificacion: { codigoLlegada: '••••', qrToken: '••••', intentosFallidos: 0, fotos: [] },
        },
      },
      n,
    )
    expect(c).toEqual([{ campo: 'Verificación', antes: '—', despues: 'Código de llegada generado' }])
    expect(JSON.stringify(c)).not.toContain('••••')

    const casa = cambiosLegibles(
      { antes: { verificacion: null }, despues: { verificacion: { metodo: 'llamada', nota: 'Portón negro' } } },
      n,
    )
    expect(casa[0]?.despues).toBe('Por llamada · “Portón negro”')

    const llegada = cambiosLegibles(
      { antes: null, despues: { llegada: { metodo: 'qr', confianza: 'alta', motivo: null } } },
      n,
    )
    expect(llegada[0]?.despues).toBe('Con el QR · confianza alta')
    expect(etiquetaAccion({ accion: 'llegada_bloqueada', entidad: 'solicitud' })).toContain('bloqueó')
  })

  it('el chat solo deja «se abrió / se cerró», en palabras', () => {
    expect(etiquetaAccion({ accion: 'chat_abierto', entidad: 'solicitud' })).toBe('Se abrió el chat del servicio')
    expect(etiquetaAccion({ accion: 'chat_cerrado', entidad: 'solicitud' })).toBe('Se cerró el chat del servicio')
    const cierre = cambiosLegibles(
      { antes: { chat: 'abierto' }, despues: { chat: 'cerrado', motivo: 'plazo' } },
      n,
    )
    expect(cierre).toEqual([
      { campo: 'Chat', antes: 'Abierto', despues: 'Cerrado' },
      { campo: 'Motivo', antes: '—', despues: 'Pasó el plazo' },
    ])
  })

  it('cambio de fecha y propina se leen en palabras, sin los datos para avisos', () => {
    expect(etiquetaAccion({ accion: 'reprogramar', entidad: 'solicitud' })).toBe('Cambió la fecha del servicio')
    expect(etiquetaAccion({ accion: 'dar_propina', entidad: 'solicitud' })).toBe('Dejó una propina')
    const cambio = cambiosLegibles(
      {
        antes: { fecha: '2026-11-30', reprogramaciones: undefined },
        despues: {
          fecha: '2026-12-02',
          reprogramaciones: [
            {
              de: { fecha: '2026-11-30', turno: 'manana' },
              a: { fecha: '2026-12-02', turno: 'tarde' },
              asignacion: 'se_mantiene',
            },
          ],
          de: { fecha: '2026-11-30', turno: 'manana' },
          asignacion: 'se_mantiene',
        },
      },
      n,
    )
    expect(cambio.map((c) => c.campo)).toEqual(['Fecha', 'Cambio de fecha'])
    expect(cambio[1]).toMatchObject({ antes: 'Sin cambios de fecha' })
    expect(cambio[1]?.despues).toContain('sigue la misma persona')
    const propina = cambiosLegibles(
      {
        antes: { propina: undefined },
        despues: { propina: { montoCentavos: 3000, metodo: 'efectivo' }, propinaDada: { montoCentavos: 3000 } },
      },
      n,
    )
    expect(propina).toEqual([{ campo: 'Propina', antes: 'Sin propina', despues: 'Q 30.00 · Efectivo' }])
  })
})
