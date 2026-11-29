import { nuevaSolicitudSchema, type Direccion } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { borradorVacio, erroresDelPaso, type Borrador } from './borrador'
import {
  MENSAJE_ELEGIR_DIRECCION,
  aEntradaConCuenta,
  direccionAGuardar,
  modoLugar,
  validarConCuenta,
  type CuentaSolicitud,
} from './con-cuenta'

const CLAVE = '6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b'
const HOY = '2026-11-29'

const casaMama: Direccion = {
  id: 'dir-1',
  alias: 'Casa de mamá',
  municipioId: 'mixco',
  zona: 7,
  direccion: '3a calle 4-18, colonia Las Brisas',
  referencias: 'Casa amarilla',
  inmueble: {
    tipo: 'casa',
    habitaciones: 2,
    banos: 1,
    niveles: 1,
    mascotas: false,
    notas: '',
    tamano: 'mediana',
  },
  verificacion: null,
  creadaEn: '2026-11-01T12:00:00.000Z',
  activa: true,
}

const cuenta: CuentaSolicitud = {
  nombre: 'Clienta Demo',
  telefono: '41230011',
  direcciones: [casaMama],
}

/** Borrador completo en los pasos 1 y 3; el lugar depende de cada prueba. */
function borrador(cambios: Partial<Borrador> = {}): Borrador {
  return {
    ...borradorVacio(),
    servicioId: 'limpieza-basica',
    fecha: '2026-12-02',
    turno: 'manana',
    aceptaPrivacidad: true,
    ...cambios,
  }
}

const lugarEscrito: Partial<Borrador> = {
  municipioId: 'guatemala',
  zona: 10,
  direccion: '4a avenida 12-59, apto 803',
  referencias: 'Avisar en garita',
}

describe('modoLugar', () => {
  it('sin direcciones guardadas siempre se escribe una nueva', () => {
    expect(modoLugar(borrador(), [])).toBe('nueva')
  })
  it('con direcciones guardadas pide elegir', () => {
    expect(modoLugar(borrador(), [casaMama])).toBe('sin-elegir')
    expect(modoLugar(borrador({ direccionId: 'dir-1' }), [casaMama])).toBe('guardada')
    expect(modoLugar(borrador({ otraDireccion: true }), [casaMama])).toBe('nueva')
  })
  it('una dirección que ya no está activa no cuenta como elegida', () => {
    const quitada = { ...casaMama, activa: false }
    expect(modoLugar(borrador({ direccionId: 'dir-1' }), [quitada])).toBe('sin-elegir')
  })
})

describe('aEntradaConCuenta', () => {
  it('con dirección guardada toma el lugar de la dirección y manda su id', () => {
    const e = aEntradaConCuenta(borrador({ direccionId: 'dir-1' }), CLAVE, cuenta)
    expect(e.direccionId).toBe('dir-1')
    expect(e.municipioId).toBe('mixco')
    expect(e.zona).toBe(7)
    expect(e.direccion).toBe(casaMama.direccion)
    expect(e.inmueble).toEqual(casaMama.inmueble)
    expect(nuevaSolicitudSchema.safeParse(e).success).toBe(true)
  })

  it('el nombre y el teléfono salen de la cuenta, no del borrador', () => {
    const e = aEntradaConCuenta(
      borrador({ direccionId: 'dir-1', nombre: 'Otro', telefono: '55550000' }),
      CLAVE,
      cuenta,
    )
    expect(e.cliente).toEqual({ nombre: 'Clienta Demo', telefono: '41230011' })
  })

  it('si la cuenta no tiene nombre, usa el que escribió', () => {
    const e = aEntradaConCuenta(borrador({ nombre: 'Ana' }), CLAVE, { ...cuenta, nombre: '' })
    expect(e.cliente.nombre).toBe('Ana')
  })

  it('con otra dirección manda lo escrito y sin direccionId', () => {
    const e = aEntradaConCuenta(
      borrador({ ...lugarEscrito, direccionId: 'dir-1', otraDireccion: true }),
      CLAVE,
      cuenta,
    )
    expect(e.direccionId).toBeNull()
    expect(e.municipioId).toBe('guatemala')
    expect(e.direccion).toBe(lugarEscrito.direccion)
  })
})

describe('direccionAGuardar', () => {
  it('solo si escribe otra dirección y marca guardarla', () => {
    const b = borrador({ ...lugarEscrito, otraDireccion: true, aliasDireccion: 'Apartamento' })
    expect(direccionAGuardar(b, cuenta)).toMatchObject({ alias: 'Apartamento', zona: 10 })
    expect(direccionAGuardar({ ...b, guardarDireccion: false }, cuenta)).toBeNull()
    expect(direccionAGuardar(borrador({ direccionId: 'dir-1' }), cuenta)).toBeNull()
  })
  it('quita la zona si el municipio no tiene zonas', () => {
    const b = borrador({
      ...lugarEscrito,
      municipioId: 'fraijanes',
      zona: 4,
      aliasDireccion: 'Casa',
    })
    expect(direccionAGuardar(b, { ...cuenta, direcciones: [] })?.zona).toBeNull()
  })
})

describe('validarConCuenta', () => {
  it('con dirección guardada no pide el lugar', () => {
    expect(validarConCuenta(borrador({ direccionId: 'dir-1' }), CLAVE, HOY, cuenta)).toEqual({})
  })

  it('sin elegir pide elegir una dirección y nada más del lugar', () => {
    const e = erroresDelPaso(validarConCuenta(borrador(), CLAVE, HOY, cuenta), 2)
    expect(e).toEqual({ direccionId: MENSAJE_ELEGIR_DIRECCION })
  })

  it('al guardar la otra dirección pide su nombre', () => {
    const b = borrador({ ...lugarEscrito, otraDireccion: true, aliasDireccion: '' })
    expect(validarConCuenta(b, CLAVE, HOY, cuenta).aliasDireccion).toBeDefined()
    expect(validarConCuenta({ ...b, guardarDireccion: false }, CLAVE, HOY, cuenta)).toEqual({})
  })

  it('con otra dirección valida el lugar escrito', () => {
    const b = borrador({ otraDireccion: true, guardarDireccion: false })
    const e = validarConCuenta(b, CLAVE, HOY, cuenta)
    expect(e.municipioId).toBeDefined()
    expect(e.direccion).toBeDefined()
  })
})
