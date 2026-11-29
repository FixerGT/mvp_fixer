import { direccionSchema, type Direccion } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import {
  POR_VERIFICAR,
  aDireccionInput,
  borradorDireccion,
  cambiaElLugar,
  formatoFechaCorta,
  textoInmueble,
  textoVerificacion,
  validarDireccion,
} from './direccion'

const oficina: Direccion = {
  id: 'dir-3',
  alias: 'Oficina',
  municipioId: 'guatemala',
  zona: 10,
  direccion: '12 calle 1-25, oficina 1204',
  referencias: 'Recepción',
  inmueble: {
    tipo: 'apartamento',
    habitaciones: 1,
    banos: 1,
    niveles: 1,
    mascotas: false,
    notas: '',
  },
  verificacion: null,
  creadaEn: '2026-11-01T12:00:00.000Z',
  activa: true,
}

describe('borrador de dirección', () => {
  it('una dirección nueva empieza vacía y sin id', () => {
    const b = borradorDireccion()
    expect(b.id).toBe('')
    expect(aDireccionInput(b)).not.toHaveProperty('id')
  })

  it('al editar conserva el id y completa el tamaño', () => {
    const b = borradorDireccion(oficina)
    expect(b.inmueble.tamano).toBeNull()
    const input = aDireccionInput(b)
    expect(input.id).toBe('dir-3')
    expect(direccionSchema.safeParse(input).success).toBe(true)
  })

  it('quita la zona si el municipio no tiene zonas', () => {
    const b = { ...borradorDireccion(oficina), municipioId: 'fraijanes' }
    expect(aDireccionInput(b).zona).toBeNull()
  })

  it('valida con las reglas del dominio', () => {
    const e = validarDireccion(borradorDireccion())
    expect(e.alias).toBeDefined()
    expect(e.municipioId).toBe('Elige tu municipio')
    expect(e.direccion).toBeDefined()
    expect(validarDireccion(borradorDireccion(oficina))).toEqual({})
  })
})

describe('cambiaElLugar', () => {
  it('detecta cambios de municipio, zona o dirección', () => {
    const b = borradorDireccion(oficina)
    expect(cambiaElLugar(oficina, b)).toBe(false)
    expect(cambiaElLugar(oficina, { ...b, alias: 'Trabajo', referencias: 'Otra' })).toBe(false)
    expect(cambiaElLugar(oficina, { ...b, zona: 9 })).toBe(true)
    expect(cambiaElLugar(oficina, { ...b, direccion: '13 calle 1-25' })).toBe(true)
  })
})

describe('textos', () => {
  it('explica cómo y cuándo se verificó, en hora de Guatemala', () => {
    // 03:00 UTC del 25 es todavía el 24 en Guatemala.
    expect(formatoFechaCorta('2026-11-25T03:00:00.000Z')).toBe('24 nov')
    const v = {
      metodo: 'llamada' as const,
      nota: '',
      por: { tipo: 'agente' as const, id: 'u', nombre: 'Equipo' },
      en: '2026-11-25T03:00:00.000Z',
    }
    expect(textoVerificacion(v)).toBe('Verificada por llamada el 24 nov')
    expect(textoVerificacion({ ...v, metodo: 'whatsapp_foto' })).toBe(
      'Verificada con foto por WhatsApp el 24 nov',
    )
    expect(textoVerificacion(null)).toBe(POR_VERIFICAR)
  })

  it('resume la casa', () => {
    expect(
      textoInmueble({
        tipo: 'casa',
        habitaciones: 3,
        banos: 2,
        niveles: 2,
        mascotas: true,
        notas: '',
        tamano: 'grande',
      }),
    ).toBe('Casa · 3 habitaciones · 2 baños · 2 niveles · con mascotas · 120 a 200 m²')
    expect(textoInmueble(oficina.inmueble)).toBe('Apartamento · 1 habitación · 1 baño')
  })
})
