import { describe, expect, it } from 'vitest'
import { detalleUbicacion, textoDistancia, textoEnCamino } from './textos'

const AHORA = Date.parse('2026-11-30T15:10:00.000Z')

describe('textos de "en camino"', () => {
  it('con tiempo estimado y sin él', () => {
    expect(textoEnCamino('Rosa', { minutos: 12, distanciaM: 3000, fuente: 'rutas' })).toBe(
      'Rosa va en camino · llega en ~12 min',
    )
    expect(textoEnCamino('Rosa', null)).toBe('Rosa va en camino')
  })

  it('dice qué tan reciente es la ubicación', () => {
    const base = { desde: '2026-11-30T15:00:00.000Z', distanciaM: null }
    expect(detalleUbicacion({ ...base, posicion: null, vigente: false }, AHORA)).toBe('Esperando su ubicación.')
    const posicion = { lat: 1, lng: 1, precisionM: 5, en: '2026-11-30T15:07:00.000Z' }
    expect(detalleUbicacion({ ...base, posicion, vigente: true }, AHORA)).toBe('Ubicación de hace 3 min.')
    expect(detalleUbicacion({ ...base, posicion, vigente: false }, AHORA)).toBe(
      'Su última ubicación es de hace 3 min.',
    )
  })

  it('distancias legibles', () => {
    expect(textoDistancia(2345)).toBe('2.3 km')
    expect(textoDistancia(447)).toBe('450 m')
  })
})
