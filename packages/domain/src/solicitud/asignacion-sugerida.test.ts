import { describe, expect, it } from 'vitest'
import { FIXO_CONFIG } from '../config/fixo.config'
import { disponibilidadPorDefecto, type Disponibilidad } from '../personal/disponibilidad'
import { elegibleParaAsignar, personaSugerida, sugerirPersonas, textoSugerencia } from './asignacion-sugerida'
import { crearSolicitud } from './maquina'
import { candidatasRapido, siguienteCandidata } from './modos'
import type { Actor, Proveedor, Solicitud } from './tipos'

const AHORA = '2026-11-28T16:00:00.000Z'
// Lunes 30 de noviembre de 2026.
const LUNES = '2026-11-30'
const DOMINGO = '2026-11-29'
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }

function persona(id: string, municipios: Proveedor['municipios'], activo = true): Proveedor {
  return {
    id,
    nombre: id[0]!.toUpperCase() + id.slice(1),
    telefono: '55550000',
    municipios,
    activo,
    foto: null,
    identidadVerificadaEn: '2026-01-01T00:00:00.000Z',
    reclamosPerdidos: 0,
  }
}

const proveedores = [
  persona('rosa', ['mixco']),
  persona('carmen', ['mixco']),
  persona('julia', ['mixco']),
  persona('marta', ['villa-nueva']),
  persona('ines', ['mixco'], false),
]
const reputaciones = {
  rosa: { estrellas: 4.8 * 20, calificaciones: 20, servicios: 25 },
  carmen: { estrellas: 4.9 * 30, calificaciones: 30, servicios: 40 },
  julia: { estrellas: 0, calificaciones: 0, servicios: 0 },
}

function solicitud(over: Partial<Solicitud> = {}, fecha = LUNES): Solicitud {
  const s = crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha,
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    { id: 's1', codigo: 'FX-0001', token: 'tok' },
    {
      actor: cliente,
      ahora: AHORA,
      clienteId: 'c1',
      hogarSnapshot: {
        tipo: 'casa',
        habitaciones: 3,
        banos: 2,
        niveles: 1,
        mascotas: false,
        municipioId: 'mixco',
        zona: 7,
      },
    },
  ).solicitud
  return { ...s, estado: 'confirmada', ...over }
}

/** Otro servicio ya asignado a `proveedorId` ese día. */
function otro(id: string, proveedorId: string, turno: Solicitud['turno'], fecha = LUNES): Solicitud {
  return { ...solicitud({}, fecha), id, codigo: id.toUpperCase(), proveedorId, estado: 'asignada', turno }
}

const ids = (xs: { proveedor: Proveedor }[]) => xs.map((x) => x.proveedor.id)
const textos = (s: Solicitud, id: string, extra: Partial<Parameters<typeof sugerirPersonas>[1]> = {}) =>
  sugerirPersonas(s, { proveedores, solicitudes: [], reputaciones, ...extra })
    .find((x) => x.proveedor.id === id)!
    .motivos.map((m) => m.texto)

describe('asignación sugerida', () => {
  it('ordena por puntaje: calificación y favorita; las que no pueden ir, al final', () => {
    const r = sugerirPersonas(solicitud(), { proveedores, solicitudes: [], reputaciones })
    expect(ids(r)).toEqual(['carmen', 'rosa', 'julia', 'ines', 'marta'])
    expect(r.map((x) => x.apta)).toEqual([true, true, true, false, false])
    expect(r[0]!.puntaje).toBe(49)
    expect(r[2]!.puntaje).toBe(30) // nueva: cuenta como 3 ★

    const conFavorita = sugerirPersonas(solicitud({ personaPreferidaId: 'rosa' }), {
      proveedores,
      solicitudes: [],
      reputaciones,
    })
    expect(ids(conFavorita).slice(0, 2)).toEqual(['rosa', 'carmen'])
    expect(conFavorita[0]!.puntaje).toBe(98)
  })

  it('da motivos legibles', () => {
    const s = solicitud({ personaPreferidaId: 'rosa' })
    const conOtro = [otro('fx-9', 'rosa', 'tarde'), otro('fx-8', 'rosa', 'tarde', '2026-12-01')]
    expect(textos(s, 'rosa', { solicitudes: conOtro })).toEqual([
      'Trabaja en Mixco',
      'Favorita del cliente',
      '4.8 ★',
      'Ya tiene 1 servicio ese día',
    ])
    expect(textos(s, 'julia')).toEqual(['Trabaja en Mixco', 'Nueva en Fixer', 'Sin otros servicios ese día'])
    expect(textos(s, 'marta')).toContain('No atiende Mixco')
    expect(textos(s, 'ines')).toContain('No está activa')
  })

  it('la carga del día resta puntos', () => {
    const s = solicitud()
    const r = sugerirPersonas(s, {
      proveedores,
      solicitudes: [otro('fx-2', 'carmen', 'tarde'), otro('fx-3', 'carmen', 'tarde', LUNES)],
      reputaciones,
    })
    const carmen = r.find((x) => x.proveedor.id === 'carmen')!
    expect(carmen.cargaDelDia).toBe(2)
    expect(carmen.puntaje).toBe(49 - 2 * FIXO_CONFIG.asignacion.pesos.porServicioDelDia)
    expect(ids(r)[0]).toBe('rosa')
  })

  it('un choque de horario impide', () => {
    const r = sugerirPersonas(solicitud(), {
      proveedores,
      solicitudes: [otro('fx-5', 'carmen', 'manana')],
      reputaciones,
    })
    const carmen = r.find((x) => x.proveedor.id === 'carmen')!
    expect(carmen.apta).toBe(false)
    expect(carmen.motivos.find((m) => m.efecto === 'impide')?.texto).toBe('Ya tiene FX-5 en ese turno')
  })

  it('lee la disponibilidad: día, turno, días libres, pausa y municipio', () => {
    const base = (id: string): Disponibilidad => disponibilidadPorDefecto(id, ['mixco'], AHORA)
    const disponibilidades: Record<string, Disponibilidad> = {
      rosa: { ...base('rosa'), semana: { ...base('rosa').semana, 1: ['tarde'] } },
      carmen: { ...base('carmen'), enPausa: true },
      julia: { ...base('julia'), diasLibres: [LUNES] },
    }
    const s = solicitud()
    const r = sugerirPersonas(s, { proveedores, solicitudes: [], reputaciones, disponibilidades })
    expect(r.filter((x) => x.apta)).toEqual([])
    expect(textos(s, 'rosa', { disponibilidades })).toContain('No trabaja el lunes en la mañana')
    expect(textos(s, 'carmen', { disponibilidades })).toContain('En pausa')
    expect(textos(s, 'julia', { disponibilidades })).toContain('Pidió ese día libre')

    const fueraDeZona = { rosa: { ...base('rosa'), municipios: ['guatemala' as const] } }
    expect(textos(s, 'rosa', { disponibilidades: fueraDeZona })).toContain('No atiende Mixco')
    // Fuera de su disponibilidad se puede asignar igual a mano; fuera de zona o inactiva, no.
    expect(r.filter(elegibleParaAsignar).map((x) => x.proveedor.id)).toEqual(['carmen', 'rosa', 'julia'])
  })

  it('sin disponibilidad guardada: lunes a sábado (el domingo no)', () => {
    const domingo = solicitud({}, DOMINGO)
    expect(personaSugerida(domingo, { proveedores, solicitudes: [], reputaciones })).toBeNull()
    expect(textos(domingo, 'rosa')).toContain('No trabaja los domingos')
  })

  it('deja fuera a la asignada y a quien rechazó', () => {
    const s = solicitud({
      proveedorId: 'carmen',
      estado: 'asignada',
      ofrecimientos: [
        { proveedorId: 'rosa', ofrecidoEn: AHORA, respondidoEn: AHORA, resultado: 'rechazado', motivo: null },
      ],
    })
    expect(ids(sugerirPersonas(s, { proveedores, solicitudes: [], reputaciones }))).toEqual(['julia', 'ines', 'marta'])
  })

  it('los pesos vienen de la configuración', () => {
    const r = sugerirPersonas(
      solicitud(),
      { proveedores, solicitudes: [], reputaciones },
      { ...FIXO_CONFIG.asignacion.pesos, estrellasSinCalificar: 5 },
    )
    expect(ids(r)[0]).toBe('julia')
  })

  it('«Fixer elige» usa el mismo orden, solo con las aptas', () => {
    const s = solicitud({ personaPreferidaId: 'rosa' })
    const datos = { proveedores, solicitudes: [], reputaciones }
    expect(ids(candidatasRapido(s, datos))).toEqual(ids(sugerirPersonas(s, datos).filter((x) => x.apta)))
    expect(siguienteCandidata(s, datos, FIXO_CONFIG)).toBe(personaSugerida(s, datos)?.proveedor.id)
  })

  it('texto para lectores de pantalla', () => {
    const x = personaSugerida(solicitud(), { proveedores, solicitudes: [], reputaciones })!
    expect(textoSugerencia(x)).toBe('Carmen: Trabaja en Mixco, 4.9 ★, Sin otros servicios ese día')
  })
})
