import { describe, expect, it } from 'vitest'
import { capaEdificios3D } from './edificios'
import { ESTILO_OSM, estiloMapa } from './estilo'

describe('estilo del mapa', () => {
  it('sin variable usa OpenStreetMap con su atribución', () => {
    expect(estiloMapa(undefined)).toBe(ESTILO_OSM)
    expect(estiloMapa('  ')).toBe(ESTILO_OSM)
    expect(JSON.stringify(ESTILO_OSM)).toContain('OpenStreetMap')
  })

  it('con variable usa ese estilo', () => {
    expect(estiloMapa('https://mapas.ejemplo/estilo.json')).toBe('https://mapas.ejemplo/estilo.json')
  })
})

describe('edificios en 3D', () => {
  it('no promete 3D sin datos de edificios', () => {
    expect(capaEdificios3D(ESTILO_OSM as never)).toBeNull()
    expect(capaEdificios3D(null)).toBeNull()
  })

  it('extruye la capa de edificios de un estilo vectorial', () => {
    const capa = capaEdificios3D({
      sources: { openmaptiles: { type: 'vector' } },
      layers: [{ id: 'building', type: 'fill', source: 'openmaptiles', 'source-layer': 'building' }],
    })
    expect(capa).toMatchObject({ type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building' })
  })

  it('si el estilo ya trae 3D no agrega otra capa', () => {
    expect(
      capaEdificios3D({
        sources: { v: { type: 'vector' } },
        layers: [
          { id: 'b', type: 'fill', source: 'v', 'source-layer': 'building' },
          { id: 'b3d', type: 'fill-extrusion', source: 'v', 'source-layer': 'building' },
        ],
      }),
    ).toBeNull()
  })
})
