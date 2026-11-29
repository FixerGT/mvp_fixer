import { SERVICIOS_INICIALES, agregarExtra, cambiarBase } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { aEntrada, borradorVacio, servicioBaseId, validar } from './borrador'

describe('borrador solicitud por hogar', () => {
  it('exige hogar y un servicio base', () => {
    const b = borradorVacio()
    const e = validar(b, crypto.randomUUID(), '2026-06-01', SERVICIOS_INICIALES)
    expect(e.hogarId).toBeTruthy()
    expect(e.items).toBeTruthy()
  })

  it('arma items con base y extras', () => {
    let items = cambiarBase([], 'limpieza-basica')
    items = agregarExtra(items, 'extra-refrigerador')
    expect(servicioBaseId(items, SERVICIOS_INICIALES)).toBe('limpieza-basica')
    const entrada = aEntrada(
      { ...borradorVacio(), hogarId: 'h1', items, fecha: '2026-06-05', turno: 'manana', metodoPago: 'transferencia', quienAbre: 'yo', personaConfianzaId: '', aceptaPrivacidad: true },
      crypto.randomUUID(),
    )
    expect(entrada.items).toHaveLength(2)
  })
})