import { SERVICIOS_INICIALES, agregarExtra, cambiarBase } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { aEntrada, borradorVacio, conPreferencia, erroresDelPaso, servicioBaseId, validar } from './borrador'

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

describe('modos y pedido en 1 toque', () => {
  const base = {
    ...borradorVacio(),
    hogarId: 'h1',
    items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
    fecha: '2026-06-05',
    turno: 'manana' as const,
    aceptaPrivacidad: true,
  }

  it('manda la favorita solo en «Fixer elige» y el precio solo «Con ofertas»', () => {
    const rapido = aEntrada({ ...base, personaPreferidaId: 'p-rosa', precioSugerido: '300' }, 'k')
    expect(rapido).toMatchObject({ personaPreferidaId: 'p-rosa' })
    expect(rapido).not.toHaveProperty('precioSugeridoCentavos')
    const ofertas = aEntrada({ ...base, modo: 'ofertas', personaPreferidaId: 'p-rosa', precioSugerido: 'Q 300.50' }, 'k')
    expect(ofertas).toMatchObject({ modo: 'ofertas', precioSugeridoCentavos: 300_50 })
    expect(ofertas).not.toHaveProperty('personaPreferidaId')
  })

  it('el precio sugerido fuera de rango lo rechaza el dominio, en el paso 4', () => {
    const e = validar({ ...base, modo: 'ofertas', precioSugerido: '10' }, crypto.randomUUID(), '2026-06-01', SERVICIOS_INICIALES)
    expect(e.precioSugerido).toMatch(/rango/)
    expect(erroresDelPaso(e, 4)).toHaveProperty('precioSugerido')
    const texto = validar({ ...base, modo: 'ofertas', precioSugerido: 'mucho' }, crypto.randomUUID(), '2026-06-01', SERVICIOS_INICIALES)
    expect(texto.precioSugerido).toBeTruthy()
  })

  it('la limpieza de siempre llena el borrador solo si está vacío', () => {
    const pref = {
      hogarId: 'h1',
      clienteId: 'c1',
      items: [{ servicioId: 'limpieza-profunda', cantidad: 1 }],
      turno: 'tarde' as const,
      metodoPago: 'efectivo' as const,
      notas: 'Perro',
      actualizadaEn: '2026-06-01T00:00:00Z',
    }
    const lleno = conPreferencia({ ...borradorVacio(), hogarId: 'h1' }, pref)
    expect(lleno).toMatchObject({ turno: 'tarde', notas: 'Perro', desdePreferencia: true })
    expect(conPreferencia(base, pref)).toBe(base)
  })
})