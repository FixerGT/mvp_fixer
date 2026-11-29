import { FIXO_CONFIG } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { decisionesPendientes } from './decisiones'

describe('decisiones pendientes de FIXO', () => {
  it('refleja los valores actuales de la configuración', () => {
    const d = decisionesPendientes(FIXO_CONFIG)
    const valor = (tema: string) => d.find((x) => x.tema === tema)?.valor
    expect(valor('Momento del pago')).toBe('Antes de asignar al personal')
    expect(valor('Requisitos para cerrar')).toBe('Llamada de cierre y pago verificado')
    expect(valor('Acceso del cliente')).toMatch(/teléfono y código/)
    expect(valor('WhatsApp')).toContain('3000 3380')
  })

  it('cambia si cambia la configuración', () => {
    const d = decisionesPendientes({
      ...FIXO_CONFIG,
      momentoPago: 'antes_de_cerrar',
      requisitosCierre: ['llamada_cierre'],
    })
    expect(d[0]?.valor).toMatch(/Después del servicio/)
    expect(d[1]?.valor).toBe('Llamada de cierre')
  })
})
