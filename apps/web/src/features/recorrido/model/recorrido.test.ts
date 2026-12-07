import { describe, expect, it } from 'vitest'
import { PASOS_RECORRIDO } from '../content/pasos'
import { PASOS_PUERTA } from '../content/pasos-puerta'
import {
  CLAVE_RECORRIDO_VISTO,
  debeArrancarGuia,
  marcarRecorridoDePuerta,
  marcarRecorridoVisto,
  recorridoDePuertaVisto,
  recorridoYaVisto,
  selectorParaViewport,
  solicitudYPostulacionSeparadas,
  validarOrdenPasos,
} from './recorrido'

describe('pasos del recorrido', () => {
  it('mantiene el orden canónico (solicitud antes de postulación)', () => {
    expect(validarOrdenPasos(PASOS_RECORRIDO)).toBe(true)
    const ids = PASOS_RECORRIDO.map((p) => p.id)
    expect(ids[0]).toBe('bienvenida')
    expect(ids.indexOf('lista-solicitudes')).toBeLessThan(ids.indexOf('etapas-postulacion'))
  })

  it('solicitudes y postulaciones no comparten paso', () => {
    expect(solicitudYPostulacionSeparadas(PASOS_RECORRIDO)).toBe(true)
    const mezclados = PASOS_RECORRIDO.filter(
      (p) => p.familia === 'solicitud' || p.familia === 'postulacion',
    )
    const familias = new Set(mezclados.map((p) => p.familia))
    expect(familias.has('solicitud')).toBe(true)
    expect(familias.has('postulacion')).toBe(true)
    expect([...familias].every((f) => f === 'solicitud' || f === 'postulacion')).toBe(true)
  })

  it('usa anclas móviles en la barra inferior', () => {
    const grupoClientes = PASOS_RECORRIDO.find((p) => p.id === 'grupo-clientes')!
    expect(selectorParaViewport(grupoClientes, 1024)).toBe('[data-tour="grupo-clientes"]')
    expect(selectorParaViewport(grupoClientes, 390)).toBe('[data-tour="nav-solicitudes-movil"]')
    expect(selectorParaViewport(PASOS_RECORRIDO.find((p) => p.id === 'grupo-general')!, 390)).toBe(
      '[data-tour="nav-mas-movil"]',
    )
    expect(selectorParaViewport(PASOS_RECORRIDO.find((p) => p.id === 'grupo-clientes')!, 1024)).not.toBe(
      selectorParaViewport(grupoClientes, 390),
    )
  })
})

describe('marcar recorrido visto', () => {
  it('guarda la clave localStorage', () => {
    const store = new Map<string, string>()
    const almacen = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v)
      },
    }
    expect(recorridoYaVisto(almacen)).toBe(false)
    marcarRecorridoVisto(almacen)
    expect(recorridoYaVisto(almacen)).toBe(true)
    expect(store.get(CLAVE_RECORRIDO_VISTO)).toBe('1')
  })

  it('sin almacén explícito usa window.localStorage (no se repite al recargar)', () => {
    const store = new Map<string, string>()
    const ls = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    }
    const g = globalThis as unknown as { window?: unknown }
    const previo = g.window
    g.window = { localStorage: ls }
    try {
      expect(recorridoYaVisto()).toBe(false)
      marcarRecorridoVisto()
      expect(recorridoYaVisto()).toBe(true)
      expect(store.get(CLAVE_RECORRIDO_VISTO)).toBe('1')
    } finally {
      g.window = previo
    }
  })

  it('la guía arranca sola solo la primera vez, en el inicio de cada puerta', () => {
    expect(debeArrancarGuia({ puerta: 'equipo', pathname: '/panel', visto: false, automatico: false })).toBe(true)
    expect(debeArrancarGuia({ puerta: 'cliente', pathname: '/mi-hogar', visto: false, automatico: false })).toBe(true)
    expect(debeArrancarGuia({ puerta: 'proveedor', pathname: '/proveedor', visto: false, automatico: false })).toBe(true)
    expect(debeArrancarGuia({ puerta: 'equipo', pathname: '/panel/resumen', visto: false, automatico: false })).toBe(false)
    expect(debeArrancarGuia({ puerta: 'cliente', pathname: '/mi-hogar', visto: true, automatico: false })).toBe(false)
    expect(debeArrancarGuia({ puerta: 'cliente', pathname: '/mi-hogar', visto: false, automatico: true })).toBe(false)
  })

  it('cada puerta recuerda su guía, y el panel también la clave anterior', () => {
    const store = new Map<string, string>()
    const almacen = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    }
    expect(recorridoDePuertaVisto('cliente', almacen)).toBe(false)
    marcarRecorridoDePuerta('cliente', almacen)
    expect(recorridoDePuertaVisto('cliente', almacen)).toBe(true)
    expect(recorridoDePuertaVisto('proveedor', almacen)).toBe(false)
    marcarRecorridoVisto(almacen)
    expect(recorridoDePuertaVisto('equipo', almacen)).toBe(true)
  })

  it('la guía corta de cada puerta empieza sin tapar un elemento y no repite ids', () => {
    for (const pasos of Object.values(PASOS_PUERTA)) {
      expect(pasos[0]?.sinAncla).toBe(true)
      expect(pasos[0]?.titulo).toBe('Te damos la bienvenida')
      expect(new Set(pasos.map((p) => p.id)).size).toBe(pasos.length)
    }
  })
})
describe('pasos de detalle', () => {
  it('abren el primer registro de su propia lista (solicitud ≠ postulación)', () => {
    const sol = PASOS_RECORRIDO.find((p) => p.id === 'detalle-solicitud')
    const post = PASOS_RECORRIDO.find((p) => p.id === 'detalle-postulacion')
    expect(sol?.abrirPrimero).toContain('lista-solicitudes')
    expect(sol?.abiertoSi).toBe('[data-detalle]')
    expect(post?.abrirPrimero).toContain('lista-postulaciones')
    expect(post?.abiertoSi).toBe('[data-detalle-post]')
  })
})
