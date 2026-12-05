import { describe, expect, it } from 'vitest'
import { rutaClienteDesdePanel, rutaDetallePanel, vieneDelPanel } from './enlaces-demo'

describe('enlaces de la demo', () => {
  it('arma la ruta del cliente con la marca del panel', () => {
    expect(rutaClienteDesdePanel('abc123')).toBe('/s/abc123?desde=panel')
  })
  it('arma la ruta de regreso al detalle', () => {
    expect(rutaDetallePanel('sol-1')).toBe('/panel/solicitud/sol-1')
  })
  it('solo reconoce desde=panel', () => {
    expect(vieneDelPanel('panel')).toBe(true)
    expect(vieneDelPanel('otro')).toBe(false)
    expect(vieneDelPanel(null)).toBe(false)
  })
})
