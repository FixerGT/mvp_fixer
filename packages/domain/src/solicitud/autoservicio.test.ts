import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import { formatoHora, formatoMomento, inicioTurnoIso, sumarHoras } from '../util/tiempo'
import { calcularCargo, limiteSinCargo, vistaCancelacion } from './cancelacion'
import { aplicar, crearSolicitud, puede, type Contexto } from './maquina'
import { limiteReprogramacion, vistaReprogramacion } from './reprogramacion'
import type { Actor, Proveedor, Solicitud } from './tipos'

/*
 * Cancelar y cambiar la fecha desde el servicio. Servicio: lunes 30 nov, turno de la mañana
 * (8:00 en Guatemala = 14:00 UTC). Política de prueba: sin cargo hasta 24 h antes, 50 % después,
 * la mitad del cargo para la persona asignada, 2 cambios de fecha hasta 24 h antes.
 */
const FECHA = '2026-11-30'
const INICIO = '2026-11-30T14:00:00.000Z'
const LIMITE = '2026-11-29T14:00:00.000Z'
const ANTES = '2026-11-28T16:00:00.000Z'

const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía' }

const rosa: Proveedor = {
  id: 'p1',
  nombre: 'Rosa Méndez',
  telefono: '55550001',
  municipios: ['mixco'],
  activo: true,
  foto: null,
  identidadVerificadaEn: null,
  reclamosPerdidos: 0,
}

function base(): Solicitud {
  return crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: FECHA,
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    { id: 's1', codigo: 'FX-0001', token: 'tok' },
    {
      actor: cliente,
      ahora: ANTES,
      clienteId: 'c1',
      hogarSnapshot: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, municipioId: 'mixco', zona: 7 },
    },
  ).solicitud
}

/** Precio aceptado (Q 350), pago verificado y Rosa asignada. */
function asignada(over: Partial<Solicitud> = {}): Solicitud {
  const s = base()
  return {
    ...s,
    estado: 'asignada',
    proveedorId: 'p1',
    cotizaciones: [
      { version: 1, montoCentavos: 35_000, detalle: 'Básica', creadaPor: agente, creadaEn: ANTES, vigente: true, aceptadaEn: ANTES },
    ],
    comprobantes: [
      {
        nombreArchivo: 'c.jpg',
        tipoMime: 'image/jpeg',
        tamanoBytes: 1000,
        subidoEn: ANTES,
        estado: 'verificado',
        motivoRechazo: null,
        revisadoPor: agente,
        revisadoEn: ANTES,
      },
    ],
    verificacion: { ...s.verificacion, codigoLlegada: '1234', qrToken: 'a'.repeat(32) },
    ...over,
  }
}

function ctx(actor: Actor, ahora: string, extra: Partial<Contexto> = {}): Contexto {
  return {
    actor,
    ahora,
    config: FIXO_CONFIG,
    solicitudes: [],
    proveedores: [rosa],
    servicios: SERVICIOS_INICIALES,
    ...extra,
  }
}

describe('plazos del servicio', () => {
  it('el turno de la mañana empieza a las 8:00 y el de la tarde a las 12:00 (hora de Guatemala)', () => {
    expect(inicioTurnoIso(FECHA, 'manana')).toBe(INICIO)
    expect(inicioTurnoIso(FECHA, 'tarde')).toBe('2026-11-30T18:00:00.000Z')
  })

  it('dice el límite como una persona: hoy, mañana o el día', () => {
    expect(formatoMomento(LIMITE, '2026-11-29T08:00:00.000Z')).toBe(`hoy ${formatoHora(LIMITE)}`)
    expect(formatoMomento(LIMITE, '2026-11-28T16:00:00.000Z')).toBe(`mañana ${formatoHora(LIMITE)}`)
    expect(formatoMomento(LIMITE, '2026-11-26T16:00:00.000Z')).toMatch(/^domingo, 29 nov, /)
  })
})

describe('cancelar según la política', () => {
  it('sin cargo hasta 24 h antes; el límite exacto todavía es sin cargo', () => {
    const s = asignada()
    expect(limiteSinCargo(s, FIXO_CONFIG)).toBe(LIMITE)
    const enElLimite = vistaCancelacion(s, 'cliente', LIMITE, FIXO_CONFIG)
    expect(enElLimite).toMatchObject({ sinCargoHasta: LIMITE, conCargo: false, cargoCentavos: 0, devolucionCentavos: 35_000 })
  })

  it('un segundo después del límite cobra el 50 % y la mitad es para la persona asignada', () => {
    const v = vistaCancelacion(asignada(), 'cliente', '2026-11-29T14:00:01.000Z', FIXO_CONFIG)
    expect(v).toMatchObject({ conCargo: true, cargoCentavos: 17_500, paraPersonalCentavos: 8_750, devolucionCentavos: 17_500 })
  })

  it('antes de aceptar el precio nunca hay cargo', () => {
    const s = { ...base(), estado: 'cotizada' as const }
    expect(vistaCancelacion(s, 'cliente', '2026-11-30T13:00:00.000Z', FIXO_CONFIG)).toMatchObject({
      sinCargoHasta: null,
      conCargo: false,
      cargoCentavos: 0,
    })
  })

  it('si cancela el equipo no hay cargo para el cliente', () => {
    expect(vistaCancelacion(asignada(), 'agente', '2026-11-30T13:00:00.000Z', FIXO_CONFIG).conCargo).toBe(false)
  })

  it('sin persona asignada, el cargo no tiene parte para el personal', () => {
    const s = asignada({ estado: 'confirmada', proveedorId: null })
    const v = vistaCancelacion(s, 'cliente', '2026-11-30T13:00:00.000Z', FIXO_CONFIG)
    expect(v.cargoCentavos).toBe(17_500)
    expect(v.paraPersonalCentavos).toBe(0)
  })

  it('el cargo puede ser un monto fijo, nunca mayor que el precio', () => {
    expect(calcularCargo(35_000, { tipo: 'monto', centavos: 10_000 })).toBe(10_000)
    expect(calcularCargo(5_000, { tipo: 'monto', centavos: 10_000 })).toBe(5_000)
    expect(calcularCargo(33_333, { tipo: 'porcentaje', valor: 50 })).toBe(16_667)
    expect(calcularCargo(0, { tipo: 'porcentaje', valor: 50 })).toBe(0)
  })

  it('aplicar guarda el cargo que vio el cliente; a tiempo no guarda cargo pero sí la devolución', () => {
    const tarde = aplicar(asignada(), { tipo: 'cancelar', motivo: 'Me surgió un viaje' }, ctx(cliente, '2026-11-30T10:00:00.000Z'))
    expect(tarde.ok).toBe(true)
    if (!tarde.ok) return
    expect(tarde.valor.solicitud.estado).toBe('cancelada')
    expect(tarde.valor.solicitud.cancelacion).toMatchObject({
      sinCargoHasta: LIMITE,
      cargo: { cargoCentavos: 17_500, paraPersonalCentavos: 8_750, devolucionCentavos: 17_500 },
    })

    const aTiempo = aplicar(asignada(), { tipo: 'cancelar', motivo: 'Me surgió un viaje' }, ctx(cliente, ANTES))
    expect(aTiempo.ok && aTiempo.valor.solicitud.cancelacion?.cargo).toEqual({
      cargoCentavos: 0,
      paraPersonalCentavos: 0,
      devolucionCentavos: 35_000,
    })

    const sinPrecio = aplicar(base(), { tipo: 'cancelar', motivo: 'Ya no lo necesito' }, ctx(cliente, ANTES))
    expect(sinPrecio.ok && sinPrecio.valor.solicitud.cancelacion?.cargo).toBeNull()
  })

  it('con otra política (monto fijo, 0 % al personal) cambia sin tocar reglas', () => {
    const config: FixoConfig = {
      ...FIXO_CONFIG,
      politicas: {
        ...FIXO_CONFIG.politicas,
        cancelacion: { horasSinCargo: 12, cargoTardio: { tipo: 'monto', centavos: 10_000 }, porcentajeParaPersonal: 0 },
      },
    }
    const s = asignada()
    expect(vistaCancelacion(s, 'cliente', '2026-11-30T01:59:59.000Z', config).conCargo).toBe(false)
    expect(vistaCancelacion(s, 'cliente', '2026-11-30T02:00:01.000Z', config)).toMatchObject({
      cargoCentavos: 10_000,
      paraPersonalCentavos: 0,
    })
  })
})

describe('cambiar la fecha', () => {
  it('se mueve la fecha, queda en la bitácora y Rosa sigue si está libre', () => {
    const r = aplicar(
      asignada(),
      { tipo: 'reprogramar', fecha: '2026-12-02', turno: 'tarde', motivo: 'Tengo una cita' },
      ctx(cliente, ANTES),
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const n = r.valor.solicitud
    expect(n).toMatchObject({ fecha: '2026-12-02', turno: 'tarde', estado: 'asignada', proveedorId: 'p1' })
    expect(n.verificacion.codigoLlegada).toBe('1234')
    expect(n.reprogramaciones).toHaveLength(1)
    expect(n.reprogramaciones?.[0]).toMatchObject({ asignacion: 'se_mantiene', de: { fecha: FECHA, turno: 'manana' } })
    expect(r.valor.evento).toMatchObject({ accion: 'reprogramar', despues: { asignacion: 'se_mantiene' } })
  })

  it('si Rosa ya tiene otro servicio ese día, se libera y vuelve a «confirmada» sin códigos', () => {
    const otro = { ...asignada(), id: 's2', codigo: 'FX-0002', fecha: '2026-12-02', turno: 'tarde' as const }
    const r = aplicar(
      asignada(),
      { tipo: 'reprogramar', fecha: '2026-12-02', turno: 'tarde', motivo: '' },
      ctx(cliente, ANTES, { solicitudes: [otro] }),
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const n = r.valor.solicitud
    expect(n).toMatchObject({ estado: 'confirmada', proveedorId: null })
    expect(n.verificacion.codigoLlegada).toBe('')
    expect(n.verificacion.qrToken).toBe('')
    expect(n.reprogramaciones?.[0]).toMatchObject({ asignacion: 'se_libera', proveedorAnteriorId: 'p1' })
    expect(n.historial.at(-1)?.estado).toBe('confirmada')
  })

  it('hasta 24 h antes: en el límite sí, un segundo después no (el equipo sí puede)', () => {
    const s = asignada()
    expect(limiteReprogramacion(s, FIXO_CONFIG)).toBe(LIMITE)
    const accion = { tipo: 'reprogramar' as const, fecha: '2026-12-03', turno: 'manana' as const, motivo: '' }
    expect(aplicar(s, accion, ctx(cliente, LIMITE)).ok).toBe(true)
    const tarde = aplicar(s, accion, ctx(cliente, '2026-11-29T14:00:01.000Z'))
    expect(tarde.ok).toBe(false)
    if (!tarde.ok) expect(tarde.error.codigo).toBe('FUERA_DE_PLAZO')
    expect(aplicar(s, accion, ctx(agente, '2026-11-29T14:00:01.000Z')).ok).toBe(true)
  })

  it('el cliente cambia la fecha 2 veces como máximo; los cambios del equipo no cuentan', () => {
    let s = asignada()
    const cambio = (fecha: string, actor: Actor) =>
      aplicar(s, { tipo: 'reprogramar', fecha, turno: 'manana', motivo: '' }, ctx(actor, ANTES))
    for (const [fecha, actor] of [
      ['2026-12-01', cliente],
      ['2026-12-02', agente],
      ['2026-12-03', cliente],
    ] as const) {
      const r = cambio(fecha, actor)
      expect(r.ok).toBe(true)
      if (r.ok) s = r.valor.solicitud
    }
    expect(vistaReprogramacion(s, 'cliente', ANTES, FIXO_CONFIG)).toMatchObject({ puede: false, restantes: 0 })
    const tercera = cambio('2026-12-04', cliente)
    expect(tercera.ok).toBe(false)
    if (!tercera.ok) expect(tercera.error.codigo).toBe('LIMITE_REPROGRAMACIONES')
    expect(puede(s, 'reprogramar', 'agente', FIXO_CONFIG).ok).toBe(true)
  })

  it('la nueva fecha es distinta, desde mañana y dentro de 60 días', () => {
    const s = asignada()
    const probar = (fecha: string, turno: 'manana' | 'tarde' = 'manana') =>
      aplicar(s, { tipo: 'reprogramar', fecha, turno, motivo: '' }, ctx(cliente, ANTES))
    for (const r of [probar(FECHA), probar('2026-11-28'), probar('2027-01-28')]) {
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.error.codigo).toBe('FECHA_INVALIDA')
    }
    expect(probar(FECHA, 'tarde').ok).toBe(true)
    expect(probar('2026-11-29').ok).toBe(true)
    expect(probar('2027-01-27').ok).toBe(true)
  })

  it('no se cambia si ya va en camino, está en curso o terminó', () => {
    expect(puede(asignada({ enCamino: { desde: ANTES } }), 'reprogramar', 'cliente', FIXO_CONFIG).ok).toBe(false)
    for (const estado of ['en_curso', 'finalizada', 'cerrada', 'cancelada'] as const) {
      expect(puede(asignada({ estado }), 'reprogramar', 'cliente', FIXO_CONFIG).ok).toBe(false)
    }
  })

  it('el personal no cambia fechas', () => {
    expect(puede(asignada(), 'reprogramar', 'proveedor', FIXO_CONFIG).ok).toBe(false)
  })

  it('el límite de horas sale de la configuración', () => {
    const config: FixoConfig = {
      ...FIXO_CONFIG,
      politicas: { ...FIXO_CONFIG.politicas, reprogramacion: { maximas: 1, horasAntes: 2, diasMaximos: 7 } },
    }
    const s = asignada()
    expect(limiteReprogramacion(s, config)).toBe(sumarHoras(INICIO, -2))
    expect(vistaReprogramacion(s, 'cliente', '2026-11-30T11:00:00.000Z', config)).toMatchObject({
      puede: true,
      restantes: 1,
      rango: { desde: '2026-12-01', hasta: '2026-12-07' },
    })
  })
})
