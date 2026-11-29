import { describe, expect, it } from 'vitest'
import { CLAVES_DEL_NAVEGADOR, cerrarSesion, claveDeCuenta, guardarSesion } from './use-sesion'

function mockAlmacen() {
  const g = globalThis as unknown as { window?: Window & typeof globalThis }
  const local = new Map<string, string>()
  const session = new Map<string, string>()
  g.window = {
    localStorage: {
      get length() {
        return local.size
      },
      key(i: number) {
        return [...local.keys()][i] ?? null
      },
      getItem: (k: string) => local.get(k) ?? null,
      setItem: (k: string, v: string) => void local.set(k, v),
      removeItem: (k: string) => void local.delete(k),
    },
    sessionStorage: {
      get length() {
        return session.size
      },
      key(i: number) {
        return [...session.keys()][i] ?? null
      },
      getItem: (k: string) => session.get(k) ?? null,
      setItem: (k: string, v: string) => void session.set(k, v),
      removeItem: (k: string) => void session.delete(k),
    },
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  } as unknown as Window & typeof globalThis
  return { local, session }
}

describe('cerrarSesion limpia claves fixer-', () => {
  it('conserva solo las claves del navegador', () => {
    const g = globalThis as unknown as { window?: Window & typeof globalThis }
    const previo = g.window
    const { local, session } = mockAlmacen()
  local.set('fixer-sesion', '{"tipo":"cliente","id":"a"}')
    local.set('fixer-solicitud-borrador', 'x')
    session.set('fixer-solicitud-borrador:cliente:a', 'y')
    for (const k of CLAVES_DEL_NAVEGADOR) local.set(k, 'ok')

    try {
      cerrarSesion()
      for (const k of CLAVES_DEL_NAVEGADOR) expect(local.get(k)).toBe('ok')
      expect(local.has('fixer-sesion')).toBe(false)
      expect(local.has('fixer-solicitud-borrador')).toBe(false)
      expect(session.size).toBe(0)
    } finally {
      g.window = previo
    }
  })
})

describe('claveDeCuenta', () => {
  it('incluye tipo e id de sesión', () => {
    expect(claveDeCuenta('fixer-x', { tipo: 'cliente', id: 'c1' })).toBe('fixer-x:cliente:c1')
    expect(claveDeCuenta('fixer-x', { tipo: 'proveedor', id: 'p-rosa' })).toBe('fixer-x:proveedor:p-rosa')
    expect(claveDeCuenta('fixer-x', null)).toBe('fixer-x')
  })
})

describe('guardarSesion cambia de cuenta', () => {
  it('limpia el borrador de la cuenta anterior', () => {
    const g = globalThis as unknown as { window?: Window & typeof globalThis }
    const previo = g.window
    const { session } = mockAlmacen()
    session.set('fixer-solicitud-borrador:cliente:a', '{"version":1}')
    guardarSesion({ tipo: 'cliente', id: 'a' })

    try {
      guardarSesion({ tipo: 'cliente', id: 'b' })
      expect(session.has('fixer-solicitud-borrador:cliente:a')).toBe(false)
    } finally {
      g.window = previo
    }
  })
})