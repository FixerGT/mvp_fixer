import { FIXO_CONFIG } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { PROPINA_INICIAL, leerPropina } from './propina'

describe('propina elegida', () => {
  const base = PROPINA_INICIAL(FIXO_CONFIG)

  it('sin propina por defecto', () => {
    expect(base.opcion).toBe('sin')
    expect(leerPropina(base, FIXO_CONFIG)).toEqual({ ok: true, valor: null })
  })

  it('un monto sugerido va en centavos con su método', () => {
    expect(leerPropina({ ...base, opcion: 3_000, metodo: 'efectivo' }, FIXO_CONFIG)).toEqual({
      ok: true,
      valor: { montoCentavos: 3_000, metodo: 'efectivo' },
    })
  })

  it('otro monto en quetzales: acepta «Q 25.50» y revisa el rango', () => {
    expect(leerPropina({ ...base, opcion: 'otro', otroMonto: 'Q 25.50' }, FIXO_CONFIG)).toMatchObject({
      ok: true,
      valor: { montoCentavos: 2_550 },
    })
    expect(leerPropina({ ...base, opcion: 'otro', otroMonto: '' }, FIXO_CONFIG).ok).toBe(false)
    expect(leerPropina({ ...base, opcion: 'otro', otroMonto: 'mucho' }, FIXO_CONFIG).ok).toBe(false)
    const poco = leerPropina({ ...base, opcion: 'otro', otroMonto: '2' }, FIXO_CONFIG)
    expect(poco.ok === false && poco.mensaje).toBe('La propina mínima es Q 5.00.')
  })
})
