import { FIXO_CONFIG, formatoHora, type VistaCancelacion } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { textoCancelacion, textoReprogramacion } from './politica'

const AHORA = '2026-11-28T16:00:00.000Z' // sábado 28, 10:00
const LIMITE = '2026-11-29T14:00:00.000Z' // domingo 29, 8:00

const vista = (over: Partial<VistaCancelacion>): VistaCancelacion => ({
  sinCargoHasta: LIMITE,
  conCargo: false,
  precioCentavos: 35_000,
  cargoCentavos: 0,
  paraPersonalCentavos: 0,
  devolucionCentavos: 0,
  ...over,
})

describe('la política dicha antes de confirmar', () => {
  it('a tiempo: «Sin cargo hasta mañana 8:00 a. m.» y qué cuesta después', () => {
    const t = textoCancelacion(vista({ devolucionCentavos: 35_000 }), AHORA, FIXO_CONFIG)
    expect(t.titulo).toBe(`Sin cargo hasta mañana ${formatoHora(LIMITE)}.`)
    expect(t.detalle).toBe('Te devolvemos Q 350.00. Después, cancelar cuesta el 50 % del precio.')
    expect(t.conCargo).toBe(false)
  })

  it('tarde: el cargo, la devolución y que parte es para el personal', () => {
    const t = textoCancelacion(
      vista({ conCargo: true, cargoCentavos: 17_500, devolucionCentavos: 17_500, paraPersonalCentavos: 8_750 }),
      AHORA,
      FIXO_CONFIG,
    )
    expect(t.titulo).toBe('Cancelar ahora tiene un cargo de Q 175.00.')
    expect(t.detalle).toMatch(/^Te devolvemos Q 175.00 de lo que pagaste\. Parte del cargo/)
    expect(t.conCargo).toBe(true)
  })

  it('antes de aceptar el precio: sin cargo', () => {
    expect(textoCancelacion(vista({ sinCargoHasta: null }), AHORA, FIXO_CONFIG).titulo).toBe('Cancelar no tiene cargo.')
  })

  it('cambiar la fecha: hasta cuándo y cuántos cambios quedan, o por qué no', () => {
    const r = { desde: '2026-11-29', hasta: '2027-01-27' }
    expect(textoReprogramacion({ puede: true, motivo: null, hasta: LIMITE, restantes: 1, rango: r }, AHORA)).toEqual({
      titulo: `Puedes cambiar la fecha sin cargo hasta mañana ${formatoHora(LIMITE)}.`,
      detalle: 'Te queda 1 cambio.',
      conCargo: false,
    })
    expect(textoReprogramacion({ puede: false, motivo: 'Ya cambiaste la fecha 2 veces.', hasta: LIMITE, restantes: 0, rango: r }, AHORA).titulo).toBe(
      'Ya cambiaste la fecha 2 veces.',
    )
  })
})
