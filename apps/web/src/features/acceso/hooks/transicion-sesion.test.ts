import { describe, expect, it } from 'vitest'
import { cambiarSesionHacia, enTransicionDeSesion } from './use-sesion'

describe('cambio de sesión con navegación (recorrido panel → Mi hogar)', () => {
  it('no redirige mientras se sale hacia la ruta destino y se limpia al llegar', () => {
    const g = globalThis as unknown as { window?: unknown }
    const previo = g.window
    const store = new Map<string, string>()
    g.window = {
      localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
      dispatchEvent: () => true,
    }
    try {
      const rutas: string[] = []
      const sesion = { tipo: 'cliente' as const, id: 'cli-gabriela', expiraEn: '2099-01-01T00:00:00.000Z' }
      cambiarSesionHacia(sesion, '/mi-hogar', (r) => rutas.push(r))
      expect(rutas).toEqual(['/mi-hogar'])
      expect(JSON.parse(store.get('fixer-sesion')!)).toEqual(sesion)
      expect(enTransicionDeSesion('/panel/ayuda')).toBe(true)
      expect(enTransicionDeSesion('/mi-hogar')).toBe(false)
      // ya llegó: la protección vuelve a funcionar normal
      expect(enTransicionDeSesion('/panel/ayuda')).toBe(false)
    } finally {
      g.window = previo
    }
  })
})
