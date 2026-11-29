import { describe, expect, it } from 'vitest'
import { borradorVacio } from './borrador'
import { paramsDesdePropiedad, prefillDesdeParams } from './prefill-propiedad'

describe('prefill desde propiedad (URL)', () => {
  it('ignora valores inválidos y aplica los buenos', () => {
    const { borrador, hayCambios } = prefillDesdeParams(
      {
        municipioId: 'guatemala',
        zona: '10',
        direccion: 'Diagonal 6, apto 502',
        tipo: 'apartamento',
        habitaciones: '2',
        banos: '2',
        niveles: '1',
        mascotas: '0',
        foo: 'bar',
      },
      borradorVacio(),
    )
    expect(hayCambios).toBe(true)
    expect(borrador.municipioId).toBe('guatemala')
    expect(borrador.zona).toBe(10)
    expect(borrador.inmueble.tipo).toBe('apartamento')
    expect(borrador.inmueble.mascotas).toBe(false)
  })

  it('rechaza municipio desconocido', () => {
    const { borrador } = prefillDesdeParams({ municipioId: 'no-existe' }, borradorVacio())
    expect(borrador.municipioId).toBe('')
  })

  it('arma query string reversible', () => {
    const q = paramsDesdePropiedad({
      municipioId: 'mixco',
      zona: 4,
      direccion: 'Casa 12',
      referencias: 'Parque',
      inmueble: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: true, notas: '' },
    })
    const { borrador } = prefillDesdeParams(Object.fromEntries(q.entries()), borradorVacio())
    expect(borrador.municipioId).toBe('mixco')
    expect(borrador.inmueble.mascotas).toBe(true)
  })
})