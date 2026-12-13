import { describe, expect, it } from 'vitest'
import {
  NO_INCLUYE_NINGUNO,
  TARIFARIO_2026_12_15,
  cotizar,
  ivaIncluido,
  lineaHoraAdicional,
  turnosDelPaquete,
  validarFechaServicio,
  zonaCubierta,
  type EntradaCotizacion,
  type Tarifario,
} from './tarifario'

// 2026-12-09 es miércoles; 2026-12-13 es domingo.
const base: EntradaCotizacion = {
  paquete: 'esencial',
  cuartos: 5,
  banos: 2,
  patio: false,
  mascotas: false,
  dosNiveles: false,
  municipioId: 'guatemala',
  zona: 10,
  fecha: '2026-12-09',
  turno: 'jornada',
  ahora: '2026-12-08T15:00:00.000Z',
}

describe('tarifario de la base de conocimiento (15 dic 2026)', () => {
  it('cobra el paquete tal cual si la casa cabe en lo incluido', () => {
    const c = cotizar(base)
    expect(c.ok && c.totalCentavos).toBe(54_900)
    expect(c.ok && c.tarifa).toBe('semana')
    expect(c.ok && c.tarifarioId).toBe('2026-12-15')
    expect(c.ok && c.requiereRevision).toBe(false)
  })

  it('los tres paquetes y sus precios de lunes a sábado y de domingo', () => {
    const ids = TARIFARIO_2026_12_15.paquetes.map((p) => [p.id, p.precio.semana, p.precio.domingo])
    expect(ids).toEqual([
      ['cocina-banos', 12_900, 18_900],
      ['express', 31_900, 43_900],
      ['esencial', 54_900, 78_900],
    ])
  })

  it('suma cuartos y baños que pasen de lo incluido', () => {
    const c = cotizar({ ...base, paquete: 'express', turno: 'manana', cuartos: 4, banos: 3 })
    expect(c.ok && c.totalCentavos).toBe(31_900 + 5_900 + 5_900)
    expect(c.ok && c.lineas).toHaveLength(3)
  })

  it('los adicionales de domingo valen Q79, Q99 y Q109', () => {
    const a = Object.fromEntries(TARIFARIO_2026_12_15.adicionales.map((x) => [x.id, x.precio.domingo]))
    expect(a).toEqual({ cuarto: 7_900, bano: 7_900, patio: 9_900, mascotas: 10_900 })
  })

  it('suma patio y mascotas', () => {
    const c = cotizar({ ...base, patio: true, mascotas: true })
    expect(c.ok && c.totalCentavos).toBe(54_900 + 6_900 + 7_900)
  })

  it('usa la tarifa de domingo con 48 horas de anticipación', () => {
    const c = cotizar({ ...base, fecha: '2026-12-13', patio: true })
    expect(c.ok && c.tarifa).toBe('domingo')
    expect(c.ok && c.totalCentavos).toBe(78_900 + 9_900)
  })

  it('manda fuera de zona al listado de espera', () => {
    expect(cotizar({ ...base, zona: 11 })).toEqual({ ok: false, motivo: 'fuera_de_zona' })
    expect(cotizar({ ...base, municipioId: 'mixco' })).toEqual({ ok: false, motivo: 'fuera_de_zona' })
  })

  it('Cocina y baños no incluye cuartos', () => {
    const solo = cotizar({ ...base, paquete: 'cocina-banos', turno: 'tarde', cuartos: 0, banos: 1 })
    expect(solo.ok && solo.totalCentavos).toBe(12_900)
    expect(cotizar({ ...base, paquete: 'cocina-banos', turno: 'tarde', cuartos: 2, banos: 1 })).toEqual({
      ok: false,
      motivo: 'paquete_no_alcanza',
    })
  })

  it('reconoce las zonas cubiertas', () => {
    for (const z of [1, 4, 5, 10, 16]) expect(zonaCubierta('guatemala', z)).toBe(true)
    expect(zonaCubierta('guatemala', 2)).toBe(false)
    expect(zonaCubierta('guatemala', null)).toBe(false)
  })

  it('separa el IVA que ya viene dentro del precio', () => {
    expect(ivaIncluido(11_200)).toBe(1_200)
    expect(ivaIncluido(54_900)).toBe(5_882)
  })

  it('cada paquete trae qué incluye, qué no y los insumos', () => {
    for (const p of TARIFARIO_2026_12_15.paquetes) {
      expect(p.incluye.length).toBeGreaterThan(0)
      expect(p.noIncluye.length).toBeGreaterThan(0)
      expect(p.insumos).not.toBe('')
    }
    expect(NO_INCLUYE_NINGUNO.length).toBeGreaterThan(5)
  })
})

describe('turnos y modalidades', () => {
  it('Esencial con 1 persona es jornada completa', () => {
    const c = cotizar({ ...base, turno: 'jornada' })
    expect(c.ok && c.modalidad).toMatchObject({ id: 'una_persona', personas: 1, horas: 8 })
  })

  it('«Esencial rápido»: 2 personas en un turno de 4 horas, al mismo precio', () => {
    const c = cotizar({ ...base, turno: 'tarde', modalidad: 'dos_personas' })
    expect(c.ok && c.totalCentavos).toBe(54_900)
    expect(c.ok && c.modalidad).toMatchObject({ id: 'dos_personas', personas: 2, horas: 4 })
  })

  it('Esencial en medio turno se entiende como 2 personas aunque no se indique', () => {
    const c = cotizar({ ...base, turno: 'manana' })
    expect(c.ok && c.modalidad.id).toBe('dos_personas')
  })

  it('Express y Cocina y baños no van en jornada completa', () => {
    expect(cotizar({ ...base, paquete: 'express', turno: 'jornada' })).toEqual({ ok: false, motivo: 'turno_no_disponible' })
    expect(cotizar({ ...base, paquete: 'cocina-banos', cuartos: 0, banos: 1, turno: 'jornada' })).toEqual({
      ok: false,
      motivo: 'turno_no_disponible',
    })
  })

  it('Express no tiene versión de 2 personas', () => {
    expect(cotizar({ ...base, paquete: 'express', turno: 'manana', modalidad: 'dos_personas' })).toEqual({
      ok: false,
      motivo: 'modalidad_no_disponible',
    })
  })

  it('lista los turnos que admite cada paquete', () => {
    expect(turnosDelPaquete('express')).toEqual(['manana', 'tarde'])
    expect(turnosDelPaquete('esencial')).toEqual(['jornada', 'manana', 'tarde'])
    expect(turnosDelPaquete('esencial', 'una_persona')).toEqual(['jornada'])
  })
})

describe('casas de dos niveles', () => {
  it('solo se ofrece Esencial y el precio lo confirma el equipo', () => {
    const c = cotizar({ ...base, dosNiveles: true })
    expect(c.ok && c.requiereRevision).toBe(true)
    expect(c.ok && c.motivosRevision).toEqual(['dos_niveles'])
    expect(cotizar({ ...base, dosNiveles: true, paquete: 'express', turno: 'manana' })).toEqual({
      ok: false,
      motivo: 'paquete_no_disponible_dos_niveles',
    })
    expect(cotizar({ ...base, dosNiveles: true, paquete: 'cocina-banos', cuartos: 0, banos: 1, turno: 'manana' })).toEqual({
      ok: false,
      motivo: 'paquete_no_disponible_dos_niveles',
    })
  })

  it('ejemplo de la BC: 6 habitaciones, 3 baños y patio = Q736', () => {
    const c = cotizar({ ...base, dosNiveles: true, cuartos: 6, banos: 3, patio: true })
    expect(c.ok && c.totalCentavos).toBe(54_900 + 5_900 + 5_900 + 6_900)
    expect(c.ok && c.totalCentavos).toBe(73_600)
    expect(c.ok && c.requiereRevision).toBe(true)
  })
})

describe('horas que no caben en el turno', () => {
  it('Express con patio o mascotas excede las 4 horas y pasa a revisión', () => {
    const c = cotizar({ ...base, paquete: 'express', turno: 'manana', cuartos: 3, banos: 2, patio: true, mascotas: true })
    expect(c.ok && c.requiereRevision).toBe(true)
    expect(c.ok && c.motivosRevision).toEqual(['excede_turno'])
    expect(c.ok && [c.horasEstimadas, c.horasDelTurno]).toEqual([6, 4])
  })

  it('Cocina y baños con patio y mascotas todavía cabe en el turno', () => {
    const c = cotizar({ ...base, paquete: 'cocina-banos', turno: 'tarde', cuartos: 0, banos: 1, patio: true, mascotas: true })
    expect(c.ok && c.requiereRevision).toBe(false)
  })

  it('si el tarifario no suma horas de extras, no hay revisión', () => {
    const sinHoras: Tarifario = { ...TARIFARIO_2026_12_15, extrasSumanHoras: false }
    const c = cotizar({ ...base, paquete: 'express', turno: 'manana', cuartos: 3, banos: 2, patio: true }, sinHoras)
    expect(c.ok && c.requiereRevision).toBe(false)
  })

  it('la hora adicional cuesta Q69 y la agrega el equipo', () => {
    expect(lineaHoraAdicional(2, 'semana')).toEqual({ concepto: 'Hora adicional', cantidad: 2, montoCentavos: 13_800 })
  })
})

describe('validarFechaServicio', () => {
  const v = (fecha: string, ahora: string, turno: 'manana' | 'tarde' | 'jornada' = 'manana') =>
    validarFechaServicio({ fecha, turno, ahora })

  it('lunes a sábado desde mañana', () => {
    expect(v('2026-12-09', '2026-12-08T15:00:00.000Z')).toEqual({ ok: true, tarifa: 'semana' })
    expect(v('2026-12-12', '2026-12-08T15:00:00.000Z')).toEqual({ ok: true, tarifa: 'semana' }) // sábado
  })

  it('no hay servicio el mismo día ni en el pasado', () => {
    expect(v('2026-12-08', '2026-12-08T15:00:00.000Z')).toEqual({ ok: false, motivo: 'mismo_dia' })
    expect(v('2026-12-07', '2026-12-08T15:00:00.000Z')).toEqual({ ok: false, motivo: 'fecha_pasada' })
  })

  it('«hoy» es el de Guatemala, no el de UTC', () => {
    // 2026-12-09T03:00Z es el 8 de diciembre a las 21:00 en Guatemala: mañana es el 9.
    expect(v('2026-12-09', '2026-12-09T03:00:00.000Z')).toEqual({ ok: true, tarifa: 'semana' })
    expect(v('2026-12-08', '2026-12-09T03:00:00.000Z')).toEqual({ ok: false, motivo: 'mismo_dia' })
  })

  it('hasta 60 días adelante', () => {
    expect(v('2027-02-06', '2026-12-08T15:00:00.000Z')).toEqual({ ok: true, tarifa: 'semana' }) // 60 días, sábado
    expect(v('2027-02-08', '2026-12-08T15:00:00.000Z')).toEqual({ ok: false, motivo: 'fecha_muy_lejana' })
  })

  it('el domingo pide 48 horas antes de que empiece el turno', () => {
    // Domingo 13: la mañana empieza el 13 a las 8:00 GT = 14:00Z. 48 h antes: 11 a las 14:00Z.
    expect(v('2026-12-13', '2026-12-11T14:00:00.000Z')).toEqual({ ok: true, tarifa: 'domingo' })
    expect(v('2026-12-13', '2026-12-11T14:00:01.000Z')).toEqual({ ok: false, motivo: 'domingo_sin_anticipacion' })
    expect(v('2026-12-13', '2026-12-12T15:00:00.000Z')).toEqual({ ok: false, motivo: 'domingo_sin_anticipacion' })
  })

  it('la tarde del domingo da una hora más de margen', () => {
    // La tarde empieza a las 13:00 GT = 19:00Z; 48 h antes: el 11 a las 19:00Z.
    expect(v('2026-12-13', '2026-12-11T18:00:00.000Z', 'tarde')).toEqual({ ok: true, tarifa: 'domingo' })
  })

  it('rechaza fechas mal formadas', () => {
    expect(v('mañana', '2026-12-08T15:00:00.000Z')).toEqual({ ok: false, motivo: 'fecha_mal_formada' })
    expect(v('2026-13-40', '2026-12-08T15:00:00.000Z')).toEqual({ ok: false, motivo: 'fecha_mal_formada' })
  })

  it('cotizar respeta la validación de fecha', () => {
    expect(cotizar({ ...base, fecha: '2026-12-13', ahora: '2026-12-12T15:00:00.000Z' })).toEqual({
      ok: false,
      motivo: 'domingo_sin_anticipacion',
    })
  })
})

describe('tarifario versionado', () => {
  it('una versión nueva no cambia lo cotizado con la anterior', () => {
    const nueva: Tarifario = {
      ...TARIFARIO_2026_12_15,
      id: '2027-03-01',
      vigenteDesde: '2027-03-01',
      paquetes: TARIFARIO_2026_12_15.paquetes.map((p) =>
        p.id === 'express' ? { ...p, precio: { semana: 34_900, domingo: 47_900 } } : p,
      ),
    }
    const entrada = { ...base, paquete: 'express' as const, turno: 'manana' as const, cuartos: 3, banos: 2 }
    const vieja = cotizar(entrada, TARIFARIO_2026_12_15)
    const actual = cotizar(entrada, nueva)
    expect(vieja.ok && vieja.totalCentavos).toBe(31_900)
    expect(actual.ok && actual.totalCentavos).toBe(34_900)
    expect(actual.ok && actual.tarifarioId).toBe('2027-03-01')
  })

  it('las zonas salen del tarifario', () => {
    const conZona11: Tarifario = { ...TARIFARIO_2026_12_15, zonas: { municipioId: 'guatemala', zonas: [1, 4, 5, 10, 11, 16] } }
    expect(zonaCubierta('guatemala', 11)).toBe(false)
    expect(zonaCubierta('guatemala', 11, conZona11)).toBe(true)
  })
})
