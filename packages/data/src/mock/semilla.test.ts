import { ESTADOS, buscarChoque, hoyEnGuatemala, sumarDias, type Estado } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { crearSemilla, PROVEEDORES_DEMO } from './semilla'

const AHORA = new Date('2026-11-28T15:00:00Z')

describe('semilla de la demo', () => {
  it('se arma sin errores: todas las transiciones pasan por aplicar()', () => {
    // crearSemilla lanza un error si alguna acción es rechazada por las reglas del dominio.
    expect(() => crearSemilla(AHORA)).not.toThrow()
  })

  it('hay al menos una solicitud en cada uno de los 8 estados', () => {
    const { solicitudes } = crearSemilla(AHORA)
    const conteo = Object.fromEntries(ESTADOS.map((e) => [e, 0])) as Record<Estado, number>
    for (const s of solicitudes) conteo[s.estado]++
    expect(ESTADOS).toHaveLength(8)
    for (const e of ESTADOS) expect(conteo[e], e).toBeGreaterThanOrEqual(1)
    expect(solicitudes).toHaveLength(18)
  })

  it('cada solicitud tiene bitácora y su historial termina en el estado actual', () => {
    const { solicitudes, bitacora } = crearSemilla(AHORA)
    for (const s of solicitudes) {
      expect(s.historial.at(-1)!.estado, s.codigo).toBe(s.estado)
      expect(bitacora.some((b) => b.entidadId === s.id && b.accion === 'crear'), s.codigo).toBe(true)
    }
  })

  it('tiene la variedad que pide la demo', () => {
    const { solicitudes } = crearSemilla(AHORA)
    expect(solicitudes.some((s) => s.cotizaciones.length >= 2)).toBe(true)
    expect(solicitudes.some((s) => s.comprobantes.some((c) => c.estado === 'rechazado') && s.comprobantes.length >= 2)).toBe(true)
    expect(solicitudes.some((s) => s.llamadaCierre?.resultado === 'no_contesta')).toBe(true)
    const estrellas = new Set(solicitudes.flatMap((s) => (s.evaluacion ? [s.evaluacion.estrellas] : [])))
    for (const n of [3, 4, 5] as const) expect(estrellas.has(n), `${n} estrellas`).toBe(true)
  })

  it('nadie tiene dos servicios en la misma fecha y turno', () => {
    const { solicitudes } = crearSemilla(AHORA)
    for (const s of solicitudes.filter((x) => x.proveedorId)) {
      expect(buscarChoque(s.proveedorId!, s.fecha, s.turno, solicitudes, s.id), s.codigo).toBeNull()
    }
  })

  it('cada servicio asignado cae en un municipio que su proveedora atiende', () => {
    const { solicitudes } = crearSemilla(AHORA)
    for (const s of solicitudes.filter((x) => x.proveedorId)) {
      const p = PROVEEDORES_DEMO.find((x) => x.id === s.proveedorId)!
      expect(p.municipios, s.codigo).toContain(s.municipioId)
    }
  })

  it('las fechas son relativas a hoy: siempre hay equipo hoy y próximos servicios', () => {
    for (const iso of ['2026-11-28T15:00:00Z', '2026-11-29T03:00:00Z', '2027-03-01T20:00:00Z', '2028-02-29T07:00:00Z']) {
      const ahora = new Date(iso)
      const hoy = hoyEnGuatemala(ahora)
      const { solicitudes } = crearSemilla(ahora)
      const deHoy = solicitudes.filter((s) => s.fecha === hoy && s.proveedorId && s.estado !== 'cancelada')
      expect(deHoy.length, `hoy ${hoy}`).toBeGreaterThanOrEqual(2)
      const proximos = solicitudes.filter(
        (s) => (s.estado === 'asignada' || s.estado === 'en_curso') && s.fecha >= hoy,
      )
      expect(proximos.length, `próximos ${hoy}`).toBeGreaterThanOrEqual(3)
      expect(solicitudes.some((s) => s.estado === 'asignada' && s.fecha > hoy && s.fecha <= sumarDias(hoy, 5))).toBe(true)
    }
  })
})
