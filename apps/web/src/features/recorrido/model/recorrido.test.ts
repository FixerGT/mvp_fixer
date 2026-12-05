import { describe, expect, it } from 'vitest'
import { PASOS_RECORRIDO } from '../content/pasos'
import {
  CLAVE_RECORRIDO_VISTO,
  marcarRecorridoVisto,
  puedeAutoArrancarRecorrido,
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

  it('auto-arranque solo en /panel o /panel/resumen', () => {
    expect(puedeAutoArrancarRecorrido('/panel', false)).toBe(true)
    expect(puedeAutoArrancarRecorrido('/panel/resumen', false)).toBe(true)
    expect(puedeAutoArrancarRecorrido('/panel/postulaciones', false)).toBe(false)
    expect(puedeAutoArrancarRecorrido('/panel', true)).toBe(false)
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
