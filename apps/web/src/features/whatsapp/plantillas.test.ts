import { ESTADOS, enlaceWhatsApp, type Solicitud } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { mensajeWhatsApp } from './plantillas'

const base = {
  codigo: 'FX-0042',
  token: 'abc123',
  estado: 'solicitada',
  fecha: '2026-12-03',
  turno: 'manana',
  cliente: { nombre: 'Karla Morales', telefono: '50120088' },
  cotizaciones: [
    {
      version: 2,
      montoCentavos: 35_000,
      detalle: 'Básica',
      vigente: true,
      aceptadaEn: null,
    },
  ],
} as unknown as Solicitud

const datos = { origen: 'https://fixer.gt/', agente: 'Lucía Pérez', proveedor: 'Rosa Méndez' }

describe('plantillas de WhatsApp', () => {
  it('hay una por estado, con el código y el enlace de seguimiento', () => {
    for (const estado of ESTADOS) {
      const m = mensajeWhatsApp({ ...base, estado }, datos)
      expect(m).toContain('FX-0042')
      expect(m).toContain('https://fixer.gt/s/abc123')
      expect(m).toMatch(/^Hola Karla,/)
      expect(m.length).toBeLessThan(260)
    }
  })

  it('usa tú, nunca vos', () => {
    for (const estado of ESTADOS) {
      const m = mensajeWhatsApp({ ...base, estado }, datos)
      expect(m).not.toMatch(/\b(vos|podés|querés|tenés|aceptá|mandá|escribinos|contanos)\b/i)
    }
  })

  it('menciona monto, fecha y turno cuando aplica', () => {
    const cot = mensajeWhatsApp({ ...base, estado: 'cotizada' }, datos)
    expect(cot).toContain('Q 350.00')
    const conf = mensajeWhatsApp({ ...base, estado: 'confirmada' }, datos)
    expect(conf).toContain('Q 350.00')
    expect(conf).toContain('jueves, 3 de diciembre')
    expect(conf).toContain('de 08:00 a 12:00')
    const asig = mensajeWhatsApp({ ...base, estado: 'asignada' }, datos)
    expect(asig).toContain('Rosa llegará')
  })

  it('se arma un enlace wa.me válido', () => {
    const url = enlaceWhatsApp(base.cliente?.telefono ?? '50120088', mensajeWhatsApp(base, datos))
    expect(url).toMatch(/^https:\/\/wa\.me\/50250120088\?text=Hola%20Karla/)
  })
})
