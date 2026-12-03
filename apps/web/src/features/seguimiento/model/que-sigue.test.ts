import { crearSolicitud, type Actor, type Solicitud } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { queSigue } from './que-sigue'

const AHORA = '2026-11-29T16:00:00.000Z' // domingo 29, 10:00
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía' }

function s(over: Partial<Solicitud> = {}): Solicitud {
  const { solicitud } = crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: '2026-11-30',
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    { id: 's1', codigo: 'FX-0001', token: 't' },
    {
      actor: cliente,
      ahora: AHORA,
      clienteId: 'c1',
      hogarSnapshot: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, municipioId: 'mixco', zona: 7 },
    },
  )
  return { ...solicitud, ...over }
}

describe('qué sigue, dicho al cliente', () => {
  it('cada estado dice qué pasa y qué sigue', () => {
    expect(queSigue(s(), AHORA)).toMatch(/^Estamos revisando tu solicitud/)
    expect(
      queSigue(
        s({
          estado: 'cotizada',
          cotizaciones: [{ version: 1, montoCentavos: 35_000, detalle: '', creadaPor: agente, creadaEn: AHORA, vigente: true, aceptadaEn: null }],
        }),
        AHORA,
      ),
    ).toBe('Tu precio está listo: Q 350.00. Acéptalo para agendar.')
    expect(queSigue(s({ estado: 'asignada', proveedorId: 'p1' }), AHORA, 'Rosa')).toBe('Rosa llega mañana entre 08:00 y 12:00.')
    expect(queSigue(s({ estado: 'asignada', enCamino: { desde: AHORA } }), AHORA, 'Rosa')).toBe('Rosa va en camino.')
    expect(queSigue(s({ estado: 'en_curso' }), AHORA, 'Rosa')).toMatch(/^Rosa está en tu casa/)
    expect(queSigue(s({ estado: 'cerrada' }), AHORA)).toBe('Servicio terminado. Tu recibo está listo.')
  })

  it('con el pago dice en qué va', () => {
    const comprobante = (estado: 'en_revision' | 'verificado' | 'rechazado') => ({
      nombreArchivo: 'c.jpg',
      tipoMime: 'image/jpeg',
      tamanoBytes: 1,
      subidoEn: AHORA,
      estado,
      motivoRechazo: null,
      revisadoPor: null,
      revisadoEn: null,
    })
    expect(queSigue(s({ estado: 'confirmada' }), AHORA)).toMatch(/Envía tu comprobante/)
    expect(queSigue(s({ estado: 'confirmada', comprobantes: [comprobante('en_revision')] }), AHORA)).toMatch(/Lo estamos revisando/)
    expect(queSigue(s({ estado: 'confirmada', comprobantes: [comprobante('verificado')] }), AHORA)).toBe(
      'Pago verificado. Estamos buscando quién te atiende mañana entre 08:00 y 12:00.',
    )
  })

  it('al terminar dice hasta cuándo puede confirmar', () => {
    const t = queSigue(
      s({ estado: 'finalizada', verificacion: { ...s().verificacion, ventanaHasta: '2026-11-30T18:30:00.000Z' } }),
      AHORA,
      'Rosa',
    )
    expect(t).toMatch(/^Rosa terminó\. Confirma o cuéntanos si hubo un problema antes de mañana /)
  })

  it('cancelada: quién canceló y si tuvo cargo', () => {
    const base = { motivo: 'x', en: AHORA, desdeEstado: 'asignada' as const }
    expect(queSigue(s({ estado: 'cancelada', cancelacion: { ...base, por: cliente, cargo: null } }), AHORA)).toBe(
      'Cancelaste esta solicitud. No tuvo cargo.',
    )
    expect(
      queSigue(
        s({
          estado: 'cancelada',
          cancelacion: { ...base, por: cliente, cargo: { cargoCentavos: 17_500, paraPersonalCentavos: 0, devolucionCentavos: 0 } },
        }),
        AHORA,
      ),
    ).toBe('Cancelaste esta solicitud. Tuvo un cargo de Q 175.00.')
    expect(queSigue(s({ estado: 'cancelada', cancelacion: { ...base, por: agente } }), AHORA)).toMatch(/^Cancelamos/)
  })
})
