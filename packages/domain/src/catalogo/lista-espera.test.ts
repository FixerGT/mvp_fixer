import { describe, expect, it } from 'vitest'
import { demandaPorZona, nuevaEntradaListaEsperaSchema, porAvisar, yaEstaEnLista, type EntradaListaEspera } from './lista-espera'

const e = (o: Partial<EntradaListaEspera> & { id: string }): EntradaListaEspera => ({
  nombre: 'Ana',
  telefono: '55550101',
  municipioId: 'guatemala',
  zona: 11,
  origen: 'web',
  creadaEn: '2026-12-10T00:00:00.000Z',
  avisadaEn: null,
  ...o,
})

describe('lista de espera', () => {
  it('valida nombre, teléfono y municipio', () => {
    expect(nuevaEntradaListaEsperaSchema.safeParse({ nombre: 'Ana', telefono: '5555 0101', municipioId: 'guatemala', zona: 11 }).success).toBe(true)
    expect(nuevaEntradaListaEsperaSchema.safeParse({ nombre: 'A', telefono: '5555 0101', municipioId: 'guatemala' }).success).toBe(false)
    expect(nuevaEntradaListaEsperaSchema.safeParse({ nombre: 'Ana', telefono: '123', municipioId: 'guatemala' }).success).toBe(false)
    expect(nuevaEntradaListaEsperaSchema.safeParse({ nombre: 'Ana', telefono: '55550101', municipioId: 'narnia' }).success).toBe(false)
  })

  it('al abrir una zona se avisa solo a quien espera esa zona y no ha sido avisado', () => {
    const lista = [e({ id: '1' }), e({ id: '2', zona: 12 }), e({ id: '3', avisadaEn: '2026-12-11T00:00:00.000Z' }), e({ id: '4', municipioId: 'mixco' })]
    expect(porAvisar(lista, { municipioId: 'guatemala', zona: 11 }).map((x) => x.id)).toEqual(['1'])
  })

  it('cuenta la demanda por zona, de mayor a menor', () => {
    const lista = [e({ id: '1', zona: 12 }), e({ id: '2' }), e({ id: '3' })]
    expect(demandaPorZona(lista)).toEqual([
      { municipioId: 'guatemala', zona: 11, total: 2 },
      { municipioId: 'guatemala', zona: 12, total: 1 },
    ])
  })

  it('no repite el mismo teléfono en la misma zona', () => {
    expect(yaEstaEnLista([e({ id: '1' })], { telefono: '5555-0101', municipioId: 'guatemala', zona: 11 })).toBe(true)
    expect(yaEstaEnLista([e({ id: '1' })], { telefono: '55550101', municipioId: 'guatemala', zona: 12 })).toBe(false)
  })
})
