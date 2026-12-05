import { describe, expect, it, vi } from 'vitest'
import { FIXO_CONFIG } from '../config/fixo.config'
import {
  CENTRO_GUATEMALA,
  centroMunicipio,
  desplazar,
  distanciaEntre,
  pinMovido,
  redondear,
} from './coordenadas'
import { enlaceGoogleMaps, enlaceWaze } from './enlaces'
import { crearEstimadorLlegada, etaLineaRecta, leerRutaOsrm, urlRutaOsrm } from './eta'

const CASA = { lat: 14.63, lng: -90.51 }

describe('coordenadas', () => {
  it('desplazar mueve los metros pedidos', () => {
    expect(distanciaEntre(CASA, desplazar(CASA, 100, 0))).toBeCloseTo(100, 0)
    expect(distanciaEntre(CASA, desplazar(CASA, 0, -250))).toBeCloseTo(250, 0)
  })

  it('el pin cuenta como movido solo si ya existía y se movió más del umbral', () => {
    expect(pinMovido(CASA, desplazar(CASA, 99, 0), 100)).toBe(false)
    expect(pinMovido(CASA, desplazar(CASA, 101, 0), 100)).toBe(true)
    expect(pinMovido(null, CASA, 100)).toBe(false)
    expect(pinMovido(CASA, null, 100)).toBe(false)
  })

  it('redondea a 6 decimales y abre el mapa en el municipio', () => {
    expect(redondear({ lat: 14.1234567, lng: -90.7654321 })).toEqual({ lat: 14.123457, lng: -90.765432 })
    expect(centroMunicipio('mixco')).not.toEqual(CENTRO_GUATEMALA)
    expect(centroMunicipio(null)).toEqual(CENTRO_GUATEMALA)
  })
})

describe('enlaces de navegación', () => {
  it('con pin llevan el punto exacto y sin claves', () => {
    expect(enlaceGoogleMaps(CASA)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=14.630000,-90.510000',
    )
    expect(enlaceWaze(CASA)).toBe('https://waze.com/ul?ll=14.630000,-90.510000&navigate=yes')
  })

  it('sin pin buscan la dirección escrita', () => {
    expect(enlaceGoogleMaps({ texto: '5a av 3-20, Mixco' })).toBe(
      'https://www.google.com/maps/search/?api=1&query=5a%20av%203-20%2C%20Mixco',
    )
    expect(enlaceWaze({ texto: '5a av' })).toBe('https://waze.com/ul?q=5a%20av&navigate=yes')
  })
})

describe('tiempo de llegada', () => {
  const cfg = FIXO_CONFIG.enCamino

  it('en línea recta: distancia × desvío a la velocidad de ciudad, mínimo 1 min', () => {
    // 3 km × 1.4 = 4.2 km a 18 km/h = 14 min.
    expect(etaLineaRecta(3000, cfg)).toEqual({ minutos: 14, distanciaM: 3000, fuente: 'linea_recta' })
    expect(etaLineaRecta(5, cfg).minutos).toBe(1)
  })

  it('arma la consulta de OSRM (lng,lat) y lee su respuesta', () => {
    expect(urlRutaOsrm('https://rutas.ejemplo/', { lat: 14.6, lng: -90.5 }, CASA)).toBe(
      'https://rutas.ejemplo/route/v1/driving/-90.50000,14.60000;-90.51000,14.63000?overview=false',
    )
    expect(leerRutaOsrm({ code: 'Ok', routes: [{ duration: 600, distance: 4000 }] })).toEqual({
      duracionS: 600,
      distanciaM: 4000,
    })
    expect(leerRutaOsrm({ code: 'NoRoute', routes: [] })).toBeNull()
    expect(leerRutaOsrm('basura')).toBeNull()
  })

  function estimador(buscar: (url: string) => Promise<unknown>, urlRutas: string | null = 'https://rutas.ejemplo') {
    let ahora = 0
    const e = crearEstimadorLlegada({ urlRutas, buscar, ahoraMs: () => ahora, config: cfg })
    return { e, avanzar: (seg: number) => (ahora += seg * 1000) }
  }

  const origen = desplazar(CASA, 3000, 0)

  it('sin servicio de rutas estima en línea recta y no consulta nada', async () => {
    const buscar = vi.fn()
    const { e } = estimador(buscar, null)
    expect((await e.estimar(origen, CASA)).fuente).toBe('linea_recta')
    expect(buscar).not.toHaveBeenCalled()
  })

  it('usa el servicio, reusa la respuesta y no consulta más de una vez cada 30 s', async () => {
    const buscar = vi.fn(async () => ({ code: 'Ok', routes: [{ duration: 900, distance: 4500 }] }))
    const { e, avanzar } = estimador(buscar)
    expect(await e.estimar(origen, CASA)).toEqual({ minutos: 15, distanciaM: 4500, fuente: 'rutas' })
    // Mismo tramo: de la caché.
    avanzar(10)
    expect((await e.estimar(origen, CASA)).minutos).toBe(15)
    // Se acercó a la mitad antes de 30 s: se ajusta la última ruta, sin consultar.
    const mitad = desplazar(CASA, 1500, 0)
    expect(await e.estimar(mitad, CASA)).toMatchObject({ minutos: 8, fuente: 'rutas' })
    expect(buscar).toHaveBeenCalledTimes(1)
    // Pasados 30 s, vuelve a consultar.
    avanzar(30)
    await e.estimar(mitad, CASA)
    expect(buscar).toHaveBeenCalledTimes(2)
  })

  it('si el servicio falla o responde mal, estima en línea recta', async () => {
    const { e } = estimador(async () => {
      throw new Error('sin red')
    })
    expect(await e.estimar(origen, CASA)).toEqual(etaLineaRecta(distanciaEntre(origen, CASA), cfg))
    const { e: e2 } = estimador(async () => ({ code: 'NoRoute' }))
    expect((await e2.estimar(origen, CASA)).fuente).toBe('linea_recta')
  })
})
