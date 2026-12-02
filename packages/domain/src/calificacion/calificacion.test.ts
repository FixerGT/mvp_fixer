import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import { aplicar, crearSolicitud, puede, type Contexto } from '../solicitud/maquina'
import type { Actor, Evaluacion, Solicitud } from '../solicitud/tipos'
import { calificacionDe, esCalificacionBaja, pideLlamadaPorCalificacion } from './calificacion'

const AHORA = '2026-12-01T16:00:00.000Z'
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía' }

function cerrada(id: string, proveedorId: string | null, evaluacion: Evaluacion | null = null): Solicitud {
  const { solicitud } = crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: '2026-11-30',
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    { id, codigo: `FX-${id}`, token: `tok-${id}` },
    {
      actor: cliente,
      ahora: AHORA,
      clienteId: 'c1',
      hogarSnapshot: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, municipioId: 'mixco', zona: 7 },
    },
  )
  return { ...solicitud, estado: 'cerrada', proveedorId, evaluacion }
}

const ev = (estrellas: Evaluacion['estrellas'], etiquetas: string[] = []): Evaluacion => ({
  estrellas,
  comentario: 'Comentario privado',
  creadaEn: AHORA,
  etiquetas,
})

const ctx = (actor: Actor = cliente): Contexto => ({
  actor,
  ahora: AHORA,
  config: FIXO_CONFIG,
  solicitudes: [],
  proveedores: [],
  servicios: SERVICIOS_INICIALES,
})

describe('calificacionDe', () => {
  it('promedio con un decimal, calificaciones, servicios y etiquetas más repetidas', () => {
    const lista = [
      cerrada('1', 'p1', ev(5, ['Puntual', 'Muy limpia'])),
      cerrada('2', 'p1', ev(4, ['Puntual'])),
      cerrada('3', 'p1', ev(4)),
      cerrada('4', 'p1'), // cerrada sin calificar: cuenta como servicio
      cerrada('5', 'p2', ev(1)),
      { ...cerrada('6', 'p1', ev(1)), estado: 'en_disputa' as const }, // no cerrada: no cuenta
    ]
    expect(calificacionDe('p1', lista)).toEqual({
      proveedorId: 'p1',
      promedio: 4.3,
      calificaciones: 3,
      servicios: 4,
      etiquetas: [
        { etiqueta: 'Puntual', veces: 2 },
        { etiqueta: 'Muy limpia', veces: 1 },
      ],
    })
  })

  it('sin calificaciones el promedio es null', () => {
    expect(calificacionDe('p9', [cerrada('1', 'p9')])).toMatchObject({ promedio: null, calificaciones: 0, servicios: 1 })
    expect(calificacionDe('p9', [])).toMatchObject({ promedio: null, servicios: 0 })
  })

  it('no expone quién calificó ni los comentarios', () => {
    const r = JSON.stringify(calificacionDe('p1', [cerrada('1', 'p1', ev(5))]))
    expect(r).not.toContain('Comentario privado')
    expect(r).not.toContain('c1')
  })
})

describe('calificación baja', () => {
  it('con 3 estrellas o menos avisa al equipo (umbral configurable)', () => {
    expect(esCalificacionBaja(3, FIXO_CONFIG)).toBe(true)
    expect(esCalificacionBaja(4, FIXO_CONFIG)).toBe(false)
    const estricto: FixoConfig = {
      ...FIXO_CONFIG,
      politicas: { ...FIXO_CONFIG.politicas, calificacion: { ...FIXO_CONFIG.politicas.calificacion, umbralAviso: 4 } },
    }
    expect(esCalificacionBaja(4, estricto)).toBe(true)
  })

  it('pide llamada mientras no haya llamada de cierre', () => {
    const s = cerrada('1', 'p1', ev(2))
    expect(pideLlamadaPorCalificacion(s, FIXO_CONFIG)).toBe(true)
    const llamada = { resultado: 'conforme' as const, nota: '', registradaPor: agente, registradaEn: AHORA }
    expect(pideLlamadaPorCalificacion({ ...s, llamadaCierre: llamada }, FIXO_CONFIG)).toBe(false)
    expect(pideLlamadaPorCalificacion(cerrada('2', 'p1', ev(5)), FIXO_CONFIG)).toBe(false)
  })

  it('evaluar guarda las etiquetas y marca en la bitácora que hay que avisar al equipo', () => {
    const r = aplicar(
      cerrada('1', 'p1'),
      { tipo: 'evaluar', estrellas: 2, comentario: 'Llegó tarde', etiquetas: ['Amable', 'Amable'] },
      ctx(),
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valor.solicitud.evaluacion).toMatchObject({ estrellas: 2, etiquetas: ['Amable'] })
    expect(r.valor.evento.despues).toMatchObject({ estrellas: 2, avisarEquipo: true, evaluacion: { etiquetas: ['Amable'] } })
  })

  it('rechaza etiquetas que no están en la lista', () => {
    const r = aplicar(cerrada('1', 'p1'), { tipo: 'evaluar', estrellas: 5, comentario: '', etiquetas: ['Inventada'] }, ctx())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.codigo).toBe('ETIQUETA_INVALIDA')
  })

  it('solo el cliente evalúa, una vez y con el servicio cerrado', () => {
    expect(puede(cerrada('1', 'p1'), 'evaluar', 'agente', FIXO_CONFIG).ok).toBe(false)
    expect(puede(cerrada('1', 'p1', ev(5)), 'evaluar', 'cliente', FIXO_CONFIG).ok).toBe(false)
    expect(puede({ ...cerrada('1', 'p1'), estado: 'finalizada' }, 'evaluar', 'cliente', FIXO_CONFIG).ok).toBe(false)
  })
})
