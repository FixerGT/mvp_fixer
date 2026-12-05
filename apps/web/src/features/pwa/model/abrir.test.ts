import { describe, expect, it } from 'vitest'
import { destinoAlAbrir, rutaDeAviso } from './abrir'

describe('abrir Fixer instalado', () => {
  it('cada cuenta abre en su pantalla', () => {
    expect(destinoAlAbrir({ tipo: 'cliente' })).toBe('/mi-hogar')
    expect(destinoAlAbrir({ tipo: 'proveedor' })).toBe('/proveedor')
    expect(destinoAlAbrir({ tipo: 'equipo' })).toBe('/panel/resumen')
    expect(destinoAlAbrir(null)).toBe('/')
  })

  it('un aviso solo abre rutas de este sitio', () => {
    const origen = 'https://fixer.example'
    expect(rutaDeAviso('/mi-hogar/servicios/abc?x=1', origen)).toBe('/mi-hogar/servicios/abc?x=1')
    expect(rutaDeAviso('https://fixer.example/proveedor', origen)).toBe('/proveedor')
    expect(rutaDeAviso('https://otro.example/robo', origen)).toBe('/abrir')
    expect(rutaDeAviso('javascript:alert(1)', origen)).toBe('/abrir')
    expect(rutaDeAviso(undefined, origen)).toBe('/abrir')
    expect(rutaDeAviso(42, origen)).toBe('/abrir')
  })
})
