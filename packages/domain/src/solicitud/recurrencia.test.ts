import { describe, expect, it } from 'vitest'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import { nuevaSolicitudSchema } from './esquemas'
import { crearSolicitud } from './maquina'
import {
  cambiarRecurrencia,
  crearRecurrencia,
  descuentoRecurrencia,
  diaDeLaSerie,
  nuevaRecurrenciaSchema,
  solicitudDeVisita,
  visitasPorCrear,
  type Recurrencia,
} from './recurrencia'
import { entradaParaRepetir, fechaParaRepetir, ultimaParaRepetir } from './repetir'
import type { Actor, Solicitud } from './tipos'

const AHORA = '2026-11-28T16:00:00.000Z'

function serie(over: Partial<Recurrencia> = {}): Recurrencia {
  const datos = nuevaRecurrenciaSchema.parse({
    hogarId: 'h1',
    items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
    turno: 'manana',
    metodoPago: 'transferencia',
    frecuencia: 'semanal',
    primeraFecha: '2026-11-30',
    primeraSolicitudId: 's1',
    personaPreferidaId: 'rosa',
    notas: 'Llaves con el guardia',
  })
  const r = crearRecurrencia(datos, { id: 'r1', ahora: AHORA, clienteId: 'c1', config: FIXO_CONFIG })
  if (!r.ok) throw new Error(r.error.mensaje)
  return { ...r.valor, ...over }
}

describe('limpieza fija', () => {
  it('la próxima visita es una semana (o 15 días) después de la primera', () => {
    expect(serie().proximaFecha).toBe('2026-12-07')
    expect(serie().solicitudes).toEqual(['s1'])
    expect(diaDeLaSerie('2026-12-07')).toBe('los lunes')
    const q = crearRecurrencia(
      nuevaRecurrenciaSchema.parse({
        hogarId: 'h1',
        items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
        turno: 'tarde',
        metodoPago: 'efectivo',
        frecuencia: 'quincenal',
        primeraFecha: '2026-11-30',
      }),
      { id: 'r2', ahora: AHORA, clienteId: 'c1', config: FIXO_CONFIG },
    )
    expect(q.ok && q.valor.proximaFecha).toBe('2026-12-14')
  })

  it('rechaza una frecuencia que Edgar no habilitó', () => {
    const solo: FixoConfig = { ...FIXO_CONFIG, recurrencia: { ...FIXO_CONFIG.recurrencia, frecuencias: ['semanal'] } }
    const r = crearRecurrencia(
      nuevaRecurrenciaSchema.parse({
        hogarId: 'h1',
        items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
        turno: 'tarde',
        metodoPago: 'efectivo',
        frecuencia: 'quincenal',
        primeraFecha: '2026-11-30',
      }),
      { id: 'r2', ahora: AHORA, clienteId: 'c1', config: solo },
    )
    expect(r.ok).toBe(false)
  })

  it('cada visita se crea unos días antes, no antes', () => {
    const r = serie()
    // 6 días antes del 7 es el 1 de diciembre.
    expect(visitasPorCrear(r, '2026-11-30', FIXO_CONFIG)).toEqual({ fechas: [], proximaFecha: '2026-12-07' })
    expect(visitasPorCrear(r, '2026-12-01', FIXO_CONFIG)).toEqual({
      fechas: ['2026-12-07'],
      proximaFecha: '2026-12-14',
    })
  })

  it('si pasaron semanas sin abrir Fixer, no pide visitas para hoy ni para antes', () => {
    const { fechas, proximaFecha } = visitasPorCrear(serie(), '2026-12-23', FIXO_CONFIG)
    expect(fechas).toEqual(['2026-12-28'])
    expect(proximaFecha).toBe('2027-01-04')
  })

  it('en pausa o cancelada no crea visitas', () => {
    expect(visitasPorCrear(serie({ estado: 'pausada' }), '2026-12-05', FIXO_CONFIG).fechas).toEqual([])
    expect(visitasPorCrear(serie({ estado: 'cancelada' }), '2026-12-05', FIXO_CONFIG).fechas).toEqual([])
  })

  it('pausar, reanudar (desde mañana, mismo día) y cancelar', () => {
    const ctx = { ahora: AHORA, hoy: '2026-12-10' }
    const pausada = cambiarRecurrencia(serie(), 'pausar', ctx)
    expect(pausada.ok && pausada.valor.estado).toBe('pausada')
    if (!pausada.ok) return
    expect(cambiarRecurrencia(pausada.valor, 'pausar', ctx).ok).toBe(false)
    const activa = cambiarRecurrencia(pausada.valor, 'reanudar', ctx)
    expect(activa.ok && activa.valor).toMatchObject({ estado: 'activa', proximaFecha: '2026-12-14' })
    const cancelada = cambiarRecurrencia(serie(), 'cancelar', ctx)
    expect(cancelada.ok && cancelada.valor.estado).toBe('cancelada')
    if (cancelada.ok) expect(cambiarRecurrencia(cancelada.valor, 'reanudar', ctx).ok).toBe(false)
  })

  it('la solicitud de cada visita repite casa, servicio, turno, pago, persona y notas', () => {
    const datos = solicitudDeVisita(serie(), '2026-12-07')
    expect(datos).toMatchObject({
      hogarId: 'h1',
      fecha: '2026-12-07',
      turno: 'manana',
      metodoPago: 'transferencia',
      modo: 'rapido',
      personaPreferidaId: 'rosa',
      notas: 'Llaves con el guardia',
    })
    expect(
      nuevaSolicitudSchema.safeParse({
        ...datos,
        idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
        aceptaPrivacidad: true,
      }).success,
    ).toBe(true)
  })

  it('todos los días avanza un día y, si se abre tarde, solo arma la ventana de anticipación', () => {
    const r = crearRecurrencia(
      nuevaRecurrenciaSchema.parse({
        hogarId: 'h1',
        items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
        turno: 'manana',
        metodoPago: 'transferencia',
        frecuencia: 'diaria',
        primeraFecha: '2026-11-30',
      }),
      { id: 'rd', ahora: AHORA, clienteId: 'c1', config: FIXO_CONFIG },
    )
    expect(r.ok && r.valor.proximaFecha).toBe('2026-12-01')
    if (!r.ok) return
    // 6 días de anticipación: del 1 al 6 de diciembre, y la siguiente queda el 7.
    expect(visitasPorCrear(r.valor, '2026-11-30', FIXO_CONFIG)).toEqual({
      fechas: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'],
      proximaFecha: '2026-12-07',
    })
    const tarde = visitasPorCrear({ ...r.valor, proximaFecha: '2026-12-01' }, '2026-12-23', FIXO_CONFIG)
    expect(tarde.fechas).toEqual(['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29'])
    expect(tarde.proximaFecha).toBe('2026-12-30')
    expect(FIXO_CONFIG.recurrencia.frecuencias).toContain('diaria')
  })

  it('descuento por recurrencia configurable (hoy 0 %)', () => {
    expect(descuentoRecurrencia(400_00, FIXO_CONFIG)).toBe(0)
    const diez: FixoConfig = { ...FIXO_CONFIG, recurrencia: { ...FIXO_CONFIG.recurrencia, descuentoPorcentaje: 10 } }
    expect(descuentoRecurrencia(400_00, diez)).toBe(40_00)
  })
})

describe('repetir la última', () => {
  const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
  function solicitud(id: string, creadaEn: string, over: Partial<Solicitud> = {}): Solicitud {
    const { solicitud: s } = crearSolicitud(
      {
        idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
        hogarId: 'h1',
        items: [
          { servicioId: 'limpieza-basica', cantidad: 1 },
          { servicioId: 'extra-horno', cantidad: 1 },
        ],
        fecha: '2026-11-30',
        turno: 'tarde',
        metodoPago: 'efectivo',
        aceptaPrivacidad: true,
        notas: 'Perro amigable',
      },
      { id, codigo: id, token: id },
      {
        actor: cliente,
        ahora: creadaEn,
        clienteId: 'c1',
        hogarSnapshot: {
          tipo: 'casa',
          habitaciones: 2,
          banos: 1,
          niveles: 1,
          mascotas: true,
          municipioId: 'guatemala',
          zona: 10,
        },
      },
    )
    return { ...s, ...over }
  }

  it('toma la más reciente que no se canceló', () => {
    const vieja = solicitud('a', '2026-11-01T00:00:00.000Z')
    const cancelada = solicitud('b', '2026-11-20T00:00:00.000Z', { estado: 'cancelada' })
    expect(ultimaParaRepetir([vieja, cancelada])?.id).toBe('a')
    expect(ultimaParaRepetir([])).toBeNull()
  })

  it('sugiere el mismo día de la semana desde mañana', () => {
    expect(fechaParaRepetir({ fecha: '2026-11-30' }, '2026-12-08')).toBe('2026-12-14')
    expect(fechaParaRepetir({ fecha: '2026-12-20' }, '2026-12-08')).toBe('2026-12-20')
  })

  it('copia todo y pide primero a la persona de la vez pasada', () => {
    const ultima = solicitud('a', AHORA, { proveedorId: 'rosa', estado: 'cerrada' })
    const e = entradaParaRepetir(ultima, {
      fecha: '2026-12-07',
      turno: 'manana',
      idempotencyKey: '0d1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
    })
    expect(e).toMatchObject({
      hogarId: 'h1',
      fecha: '2026-12-07',
      turno: 'manana',
      metodoPago: 'efectivo',
      modo: 'rapido',
      personaPreferidaId: 'rosa',
      notas: 'Perro amigable',
      aceptaPrivacidad: true,
    })
    expect(e.items).toHaveLength(2)
    expect(nuevaSolicitudSchema.safeParse(e).success).toBe(true)
  })

  it('si el modo de la última ya no está disponible, usa el predeterminado', () => {
    const ultima = solicitud('a', AHORA, { modo: 'ofertas' })
    const solo: FixoConfig = { ...FIXO_CONFIG, modos: { ...FIXO_CONFIG.modos, disponibles: ['rapido'] } }
    const e = entradaParaRepetir(ultima, { fecha: '2026-12-07', turno: 'manana', idempotencyKey: 'x' }, solo)
    expect(e.modo).toBe('rapido')
  })
})
