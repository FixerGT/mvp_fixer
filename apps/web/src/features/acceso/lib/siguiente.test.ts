import { describe, expect, it } from 'vitest'
import { rutaPermitida, rutaSiguientePara, rutaSiguienteValida } from './siguiente'

describe('rutaSiguienteValida', () => {
  it('rechaza rutas externas o vacías', () => {
    expect(rutaSiguienteValida(null, '/mi-hogar')).toBe('/mi-hogar')
    expect(rutaSiguienteValida('//evil.com', '/mi-hogar')).toBe('/mi-hogar')
  })
})

/** Bug 5: el equipo no debe terminar en Mi hogar por un siguiente de cliente. */
describe('acceso equipo vs cliente (bug 5)', () => {
  it('el cliente ignora siguiente hacia panel o proveedor', () => {
    expect(rutaSiguientePara('cliente', '/panel/resumen', '/mi-hogar')).toBe('/mi-hogar')
    expect(rutaSiguientePara('cliente', '/proveedor', '/mi-hogar')).toBe('/mi-hogar')
  })

  it('el equipo solo acepta rutas del panel', () => {
    expect(rutaSiguientePara('equipo', '/mi-hogar', '/panel/resumen')).toBe('/panel/resumen')
    expect(rutaSiguientePara('equipo', '/panel/bandeja', '/panel/resumen')).toBe('/panel/bandeja')
    expect(rutaPermitida('equipo', '/panel/resumen')).toBe(true)
    expect(rutaPermitida('equipo', '/mi-hogar')).toBe(false)
  })
})

/** Bug 6 (CTA): rutas de panel no aplican a clientes tras login. */
describe('destinos por tipo de sesión', () => {
  it('quien se postuló solo ve cómo va', () => {
    expect(rutaPermitida('postulante', '/trabaja/estado')).toBe(true)
    expect(rutaSiguientePara('postulante', '/proveedor', '/trabaja/estado')).toBe('/trabaja/estado')
    expect(rutaSiguientePara('postulante', '/panel/resumen', '/trabaja/estado')).toBe('/trabaja/estado')
  })

  it('proveedor solo a rutas /proveedor', () => {
    expect(rutaSiguientePara('proveedor', '/mi-hogar', '/proveedor')).toBe('/proveedor')
    expect(rutaSiguientePara('proveedor', '/proveedor/servicio/x', '/proveedor')).toBe(
      '/proveedor/servicio/x',
    )
  })
})