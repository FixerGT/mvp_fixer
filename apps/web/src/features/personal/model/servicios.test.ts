import type { Proveedor, ServicioParaPersonal } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import {
  accionPersonal,
  agruparServicios,
  detallesCasa,
  horaGuatemala,
  lugarCorto,
  resolverIdentidad,
  servicioPrincipal,
} from './servicios'

const HOY = '2026-11-29'

function servicio(p: Partial<ServicioParaPersonal> & { id: string }): ServicioParaPersonal {
  return {
    codigo: `FX-${p.id}`,
    estado: 'asignada',
    servicioId: 'limpieza-basica',
    fecha: HOY,
    turno: 'manana',
    municipioId: 'mixco',
    zona: 7,
    direccion: '3a calle 4-18',
    referencias: '',
    inmueble: {
      tipo: 'casa',
      habitaciones: 2,
      banos: 1,
      niveles: 1,
      mascotas: false,
      notas: '',
      tamano: null,
    },
    nombreCliente: 'Gabriela',
    llegadaRegistradaEn: null,
    llegadaBloqueada: false,
    ...p,
  }
}

const proveedor = (id: string, activo = true): Proveedor => ({
  id,
  nombre: id,
  telefono: '55550000',
  municipios: ['mixco'],
  activo,
})

describe('agruparServicios', () => {
  it('separa hoy y próximos, por fecha y turno', () => {
    const g = agruparServicios(
      [
        servicio({ id: '3', fecha: '2026-12-01' }),
        servicio({ id: '2', fecha: HOY, turno: 'tarde' }),
        servicio({ id: '1', fecha: HOY, turno: 'manana' }),
        servicio({ id: '4', fecha: '2026-11-30' }),
      ],
      HOY,
    )
    expect(g.hoy.map((s) => s.id)).toEqual(['1', '2'])
    expect(g.proximos.map((s) => s.id)).toEqual(['4', '3'])
  })

  it('lo que quedó en curso o pendiente de otro día va en hoy', () => {
    const g = agruparServicios(
      [
        servicio({ id: 'ayer', fecha: '2026-11-28', estado: 'en_curso' }),
        servicio({ id: 'olvidado', fecha: '2026-11-27' }),
      ],
      HOY,
    )
    expect(g.hoy.map((s) => s.id)).toEqual(['olvidado', 'ayer'])
    expect(g.proximos).toEqual([])
  })
})

describe('accionPersonal', () => {
  it('llegar solo el día del servicio', () => {
    expect(accionPersonal(servicio({ id: '1' }), HOY)).toBe('llegar')
    expect(accionPersonal(servicio({ id: '1', fecha: '2026-11-30' }), HOY)).toBe('esperar')
  })

  it('bloqueada si el código se bloqueó', () => {
    expect(accionPersonal(servicio({ id: '1', llegadaBloqueada: true }), HOY)).toBe('bloqueada')
  })

  it('terminar en curso; terminado al finalizar', () => {
    expect(accionPersonal(servicio({ id: '1', estado: 'en_curso' }), HOY)).toBe('terminar')
    expect(accionPersonal(servicio({ id: '1', estado: 'finalizada' }), HOY)).toBe('terminado')
  })

  it('el botón principal es para el primero de hoy con algo por hacer', () => {
    const hoy = [
      servicio({ id: 'fin', estado: 'finalizada' }),
      servicio({ id: 'a', turno: 'tarde' }),
      servicio({ id: 'b', turno: 'tarde' }),
    ]
    expect(servicioPrincipal(hoy, HOY)).toBe('a')
    expect(servicioPrincipal([servicio({ id: 'x', estado: 'finalizada' })], HOY)).toBeNull()
  })
})

describe('resolverIdentidad (?como=)', () => {
  const lista = [proveedor('p-rosa'), proveedor('p-teresa', false)]

  it('el enlace fija a la persona si existe y está activa', () => {
    expect(resolverIdentidad(lista, 'p-rosa', null)).toEqual({
      tipo: 'elegida',
      proveedor: lista[0],
      desdeEnlace: true,
    })
  })

  it('ignora un enlace inválido o inactivo y avisa', () => {
    expect(resolverIdentidad(lista, 'p-nadie', null)).toEqual({
      tipo: 'preguntar',
      enlaceInvalido: true,
    })
    expect(resolverIdentidad(lista, 'p-teresa', null)).toEqual({
      tipo: 'preguntar',
      enlaceInvalido: true,
    })
  })

  it('sin enlace usa la persona elegida antes, si sigue activa', () => {
    expect(resolverIdentidad(lista, null, 'p-rosa')).toMatchObject({
      tipo: 'elegida',
      desdeEnlace: false,
    })
    expect(resolverIdentidad(lista, null, 'p-teresa')).toEqual({
      tipo: 'preguntar',
      enlaceInvalido: false,
    })
    expect(resolverIdentidad(lista, null, null)).toEqual({
      tipo: 'preguntar',
      enlaceInvalido: false,
    })
  })
})

describe('textos de la tarjeta', () => {
  it('lugar y casa en palabras', () => {
    expect(lugarCorto({ municipioId: 'mixco', zona: 7 })).toBe('Mixco, zona 7')
    expect(
      detallesCasa({
        tipo: 'casa',
        habitaciones: 1,
        banos: 2,
        niveles: 2,
        mascotas: true,
        notas: '',
      }),
    ).toEqual(['Casa', '1 habitación', '2 baños', '2 niveles', 'Hay mascotas'])
  })

  it('hora en Guatemala', () => {
    expect(horaGuatemala('2026-11-29T14:07:00Z')).toMatch(/^8:07/)
  })
})
