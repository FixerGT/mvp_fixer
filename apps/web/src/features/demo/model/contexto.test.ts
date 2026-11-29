import { crearSemilla } from '@fixer/data'
import { hoyEnGuatemala, sumarDias } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { contextoGuion, datosDeOtroDia, solicitudNueva, visitaDeHoy } from './contexto'

const ahora = new Date('2026-11-29T15:00:00Z')
const hoy = hoyEnGuatemala(ahora)
const semilla = crearSemilla(ahora)

describe('datos de otro día', () => {
  it('los datos recién creados son de hoy', () => {
    expect(datosDeOtroDia(semilla.solicitudes, hoy)).toBe(false)
  })

  it('al día siguiente sugiere empezar de nuevo', () => {
    expect(datosDeOtroDia(semilla.solicitudes, sumarDias(hoy, 1))).toBe(true)
  })

  it('si falta la visita de hoy también lo sugiere', () => {
    expect(datosDeOtroDia([], hoy)).toBe(true)
    expect(
      datosDeOtroDia(
        semilla.solicitudes.filter((s) => s.codigo !== 'FX-0011'),
        hoy,
      ),
    ).toBe(true)
  })

  it('usa la fecha de Guatemala, no la UTC', () => {
    // 29 nov a las 11 p. m. en Guatemala ya es 30 nov en UTC.
    const noche = new Date('2026-11-30T05:00:00Z')
    const datos = crearSemilla(noche)
    expect(datosDeOtroDia(datos.solicitudes, hoyEnGuatemala(noche))).toBe(false)
    expect(visitaDeHoy(datos.solicitudes)?.fecha).toBe('2026-11-29')
  })
})

describe('solicitudes del recorrido', () => {
  it('encuentra la visita de hoy de Rosa', () => {
    const v = visitaDeHoy(semilla.solicitudes)
    expect(v?.proveedorId).toBe('p-rosa')
    expect(v?.estado).toBe('asignada')
    expect(v?.fecha).toBe(hoy)
  })

  it('no hay solicitud nueva hasta que Gabriela pide una', () => {
    expect(solicitudNueva(semilla.solicitudes)).toBeNull()
    const ctx = contextoGuion(semilla.solicitudes)
    expect(ctx.nueva).toBeNull()
    expect(ctx.hoy?.id).toBe(visitaDeHoy(semilla.solicitudes)?.id)
  })

  it('la solicitud nueva es la más reciente de Gabriela', () => {
    const base = visitaDeHoy(semilla.solicitudes)!
    const nueva = { ...base, id: 'sol-nueva', codigo: 'FX-0012', creadaEn: ahora.toISOString() }
    const ajena = {
      ...nueva,
      id: 'sol-ajena',
      clienteId: 'c-luis',
      creadaEn: new Date(ahora.getTime() + 1000).toISOString(),
    }
    expect(solicitudNueva([...semilla.solicitudes, nueva, ajena])?.id).toBe('sol-nueva')
  })
})
