import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { blobDeDataUrl } from './data-url'
import { EventosServidor, type FuenteEventos } from './eventos'

class FuenteFalsa implements FuenteEventos {
  readyState = 0
  onopen: ((ev: unknown) => void) | null = null
  onerror: ((ev: unknown) => void) | null = null
  cerrada = false
  private escuchas = new Map<string, (ev: unknown) => void>()
  addEventListener(tipo: string, cb: (ev: unknown) => void) {
    this.escuchas.set(tipo, cb)
  }
  close() {
    this.cerrada = true
    this.readyState = 2
  }
  abrir() {
    this.readyState = 1
    this.onopen?.({})
  }
  emitir(tipo: string) {
    this.escuchas.get(tipo)?.({})
  }
  fallar(cerrar = false) {
    if (cerrar) this.readyState = 2
    this.onerror?.({})
  }
}

describe('EventosServidor', () => {
  let fuentes: FuenteFalsa[]
  const avisos = { alCambio: vi.fn(), alConectar: vi.fn(), alCortar: vi.fn() }

  beforeEach(() => {
    vi.useFakeTimers()
    fuentes = []
    Object.values(avisos).forEach((f) => f.mockClear())
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function crear() {
    return EventosServidor.crear('http://api/v1/eventos', (url) => {
      expect(url).toBe('http://api/v1/eventos')
      const f = new FuenteFalsa()
      fuentes.push(f)
      return f
    }, avisos)!
  }

  it('se apaga con false y sin EventSource no conecta', () => {
    expect(EventosServidor.crear('x', false, avisos)).toBeNull()
    expect(EventosServidor.crear('x', true, avisos)).toBeNull()
  })

  it('avisa cada cambio y, al volver de un corte, pide leer otra vez', () => {
    const ev = crear()
    ev.abrir()
    ev.abrir()
    expect(fuentes).toHaveLength(1)
    fuentes[0]!.abrir()
    expect(ev.conectado).toBe(true)
    expect(avisos.alConectar).toHaveBeenCalledOnce()
    expect(avisos.alCambio).not.toHaveBeenCalled()
    fuentes[0]!.emitir('cambio')
    expect(avisos.alCambio).toHaveBeenCalledOnce()

    // El servidor cierra: se reintenta con espera y, al reconectar, se vuelve a leer.
    fuentes[0]!.fallar(true)
    expect(ev.conectado).toBe(false)
    expect(avisos.alCortar).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(2_000)
    expect(fuentes).toHaveLength(2)
    fuentes[1]!.abrir()
    expect(avisos.alCambio).toHaveBeenCalledTimes(2)
  })

  it('al cambiar la sesión abre una conexión nueva y al cerrar suelta la fuente', () => {
    const ev = crear()
    ev.abrir()
    fuentes[0]!.abrir()
    ev.reconectar()
    expect(fuentes[0]!.cerrada).toBe(true)
    expect(fuentes).toHaveLength(2)
    ev.cerrar()
    expect(fuentes[1]!.cerrada).toBe(true)
    vi.advanceTimersByTime(120_000)
    expect(fuentes).toHaveLength(2)
  })
})

describe('blobDeDataUrl', () => {
  it('convierte un data URL en base64 y rechaza lo demás', async () => {
    const b = blobDeDataUrl('data:image/webp;base64,UklGRg==')!
    expect(b.type).toBe('image/webp')
    expect([...new Uint8Array(await b.arrayBuffer())]).toEqual([0x52, 0x49, 0x46, 0x46])
    expect(blobDeDataUrl('https://ejemplo.gt/foto.jpg')).toBeNull()
    expect(blobDeDataUrl('data:image/png;base64,@@@')).toBeNull()
  })
})
