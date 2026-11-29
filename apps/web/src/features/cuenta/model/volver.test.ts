import { describe, expect, it } from 'vitest'
import { VOLVER_POR_DEFECTO, rutaEntrar, rutaVolver } from './volver'

describe('rutaVolver', () => {
  it('acepta rutas internas', () => {
    expect(rutaVolver('/solicitar')).toBe('/solicitar')
    expect(rutaVolver('/mi/direcciones')).toBe('/mi/direcciones')
    expect(rutaVolver('/s/abc?x=1#y')).toBe('/s/abc?x=1#y')
  })

  it('sin valor usa la ruta por defecto', () => {
    expect(rutaVolver(null)).toBe(VOLVER_POR_DEFECTO)
    expect(rutaVolver(undefined)).toBe(VOLVER_POR_DEFECTO)
    expect(rutaVolver('')).toBe(VOLVER_POR_DEFECTO)
    expect(rutaVolver(null, '/solicitar')).toBe('/solicitar')
  })

  it('rechaza otros sitios y esquemas', () => {
    const malos = [
      'https://otro.com',
      '//otro.com',
      '/\\otro.com',
      '/\\/otro.com',
      'javascript:alert(1)',
      'mi',
      '/ruta con espacio',
      '/ruta\ncon-salto',
      '/ruta\tcon-tab',
      '/a\\b',
      '/' + 'x'.repeat(600),
    ]
    for (const malo of malos) expect(rutaVolver(malo)).toBe(VOLVER_POR_DEFECTO)
  })
})

describe('rutaEntrar', () => {
  it('arma el enlace a entrar con la ruta de regreso', () => {
    expect(rutaEntrar('/solicitar')).toBe('/entrar?volver=%2Fsolicitar')
  })

  it('no deja pasar rutas externas', () => {
    expect(rutaEntrar('//otro.com')).toBe('/entrar?volver=%2Fmi')
  })
})
