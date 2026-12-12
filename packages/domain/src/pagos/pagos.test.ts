import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES, type ServicioCatalogo } from '../catalogo/servicios'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import { aplicar, crearSolicitud, type Contexto } from '../solicitud/maquina'
import type { Actor, Solicitud } from '../solicitud/tipos'
import { revisarPropina } from './propina'
import { reciboDe } from './recibo'

const AHORA = '2026-12-01T16:00:00.000Z'
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía' }

function cerrada(over: Partial<Solicitud> = {}): Solicitud {
  const { solicitud } = crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [
        { servicioId: 'express', cantidad: 1 },
        { servicioId: 'extra-patio', cantidad: 1 },
      ],
      fecha: '2026-11-30',
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    { id: 's1', codigo: 'FX-0001', token: 'tok' },
    {
      actor: cliente,
      ahora: AHORA,
      clienteId: 'c1',
      hogarSnapshot: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, municipioId: 'mixco', zona: 7 },
    },
  )
  return {
    ...solicitud,
    estado: 'cerrada',
    proveedorId: 'p1',
    cotizaciones: [
      { version: 1, montoCentavos: 35_000, detalle: 'Básica + refri', creadaPor: agente, creadaEn: AHORA, vigente: true, aceptadaEn: AHORA },
    ],
    comprobantes: [
      {
        nombreArchivo: 'c.jpg',
        tipoMime: 'image/jpeg',
        tamanoBytes: 1000,
        subidoEn: AHORA,
        estado: 'verificado',
        motivoRechazo: null,
        revisadoPor: agente,
        revisadoEn: '2026-11-28T17:00:00.000Z',
      },
    ],
    verificacion: {
      ...solicitud.verificacion,
      confirmacion: { por: 'cliente', en: '2026-11-30T20:00:00.000Z', efectivoDeclaradoCentavos: null },
    },
    ...over,
  }
}

const ctx = (): Contexto => ({
  actor: cliente,
  ahora: AHORA,
  config: FIXO_CONFIG,
  solicitudes: [],
  proveedores: [],
  servicios: SERVICIOS_INICIALES,
})

describe('propina', () => {
  it('entre el mínimo y el máximo, en centavos enteros y con un método permitido', () => {
    expect(revisarPropina(2_000, 'transferencia', FIXO_CONFIG).ok).toBe(true)
    expect(revisarPropina(500, 'efectivo', FIXO_CONFIG).ok).toBe(true)
    expect(revisarPropina(50_000, 'efectivo', FIXO_CONFIG).ok).toBe(true)
    for (const [monto, metodo] of [
      [499, 'efectivo'],
      [50_001, 'efectivo'],
      [1_000.5, 'efectivo'],
      [2_000, 'tarjeta'],
    ] as const) {
      const r = revisarPropina(monto, metodo, FIXO_CONFIG)
      expect(r.ok, `${monto} ${metodo}`).toBe(false)
    }
    const conTarjeta: FixoConfig = {
      ...FIXO_CONFIG,
      politicas: { ...FIXO_CONFIG.politicas, propina: { ...FIXO_CONFIG.politicas.propina, metodos: ['tarjeta'] } },
    }
    expect(revisarPropina(2_000, 'tarjeta', conTarjeta).ok).toBe(true)
  })

  it('se registra una vez, para la persona que hizo el servicio, y queda en la bitácora sin más datos', () => {
    const r = aplicar(cerrada(), { tipo: 'dar_propina', montoCentavos: 3_000, metodo: 'efectivo' }, ctx())
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valor.solicitud.propina).toEqual({
      montoCentavos: 3_000,
      metodo: 'efectivo',
      proveedorId: 'p1',
      paraPersonalCentavos: 3_000,
      en: AHORA,
      pagadaAlPersonalEn: null,
    })
    expect(r.valor.evento).toMatchObject({ accion: 'dar_propina', despues: { propinaDada: { montoCentavos: 3_000, metodo: 'efectivo' }, propina: { montoCentavos: 3_000 } } })
    const otra = aplicar(r.valor.solicitud, { tipo: 'dar_propina', montoCentavos: 1_000, metodo: 'efectivo' }, ctx())
    expect(otra.ok).toBe(false)
    if (!otra.ok) expect(otra.error.codigo).toBe('YA_TIENE_PROPINA')
  })

  it('solo al terminar y solo el cliente', () => {
    const r = aplicar(cerrada({ estado: 'finalizada' }), { tipo: 'dar_propina', montoCentavos: 3_000, metodo: 'efectivo' }, ctx())
    expect(r.ok).toBe(false)
    const delEquipo = aplicar(cerrada(), { tipo: 'dar_propina', montoCentavos: 3_000, metodo: 'efectivo' }, { ...ctx(), actor: agente })
    expect(delEquipo.ok).toBe(false)
  })
})

describe('recibo', () => {
  it('servicio cerrado: precio acordado, propina, total, método y nota de que no es factura', () => {
    const s = cerrada({ propina: { montoCentavos: 3_000, metodo: 'efectivo', proveedorId: 'p1', paraPersonalCentavos: 3_000, en: AHORA, pagadaAlPersonalEn: null } })
    const r = reciboDe(s, SERVICIOS_INICIALES, 'Rosa Méndez')
    expect(r).toMatchObject({
      numero: 'R-FX-0001',
      tipo: 'servicio',
      subtotalCentavos: 35_000,
      propinaCentavos: 3_000,
      totalCentavos: 38_000,
      metodoPago: 'transferencia',
      metodoPropina: 'efectivo',
      pagoVerificadoEn: '2026-11-28T17:00:00.000Z',
      emitidoEn: '2026-11-30T20:00:00.000Z',
      personal: 'Rosa',
      esFactura: false,
    })
    // Con precios del tarifario: concepto por concepto y un descuento si lo acordado es menor.
    expect(r?.lineas).toEqual([
      { tipo: 'servicio', concepto: 'Express', cantidad: 1, montoCentavos: 31_900 },
      { tipo: 'extra', concepto: 'Patio hasta 20 m²', cantidad: 1, montoCentavos: 6_900 },
      { tipo: 'descuento', concepto: 'Descuento', cantidad: 1, montoCentavos: -3_800 },
      { tipo: 'propina', concepto: 'Propina para Rosa', cantidad: 1, montoCentavos: 3_000 },
    ])
  })

  it('el desglose sale del tarifario, no del precio del catálogo, y ajusta a lo acordado', () => {
    const catalogo: ServicioCatalogo[] = SERVICIOS_INICIALES.map((sv) => ({ ...sv, precioDesdeCentavos: sv.tipo === 'base' ? 30_000 : 8_000 }))
    const r = reciboDe(cerrada(), catalogo, null)
    const servicio = r?.lineas.find((l) => l.tipo === 'servicio')?.montoCentavos ?? 0
    const suma = r?.lineas.reduce((t, l) => t + (l.montoCentavos ?? 0), 0)
    expect(suma).toBe(35_000)
    expect(r?.lineas.find((l) => l.tipo === 'extra')?.montoCentavos).toBe(6_900)
    const ajuste = r?.lineas.find((l) => l.tipo === 'descuento' || l.tipo === 'ajuste')
    expect(ajuste?.montoCentavos).toBe(35_000 - servicio - 6_900)
  })

  it('cancelado tarde: recibo del cargo; cancelado sin cargo o sin cerrar: no hay recibo', () => {
    const cancelada = cerrada({
      estado: 'cancelada',
      cancelacion: {
        motivo: 'Viaje',
        por: cliente,
        en: AHORA,
        desdeEstado: 'asignada',
        sinCargoHasta: '2026-11-29T14:00:00.000Z',
        cargo: { cargoCentavos: 17_500, paraPersonalCentavos: 8_750, devolucionCentavos: 17_500 },
      },
    })
    expect(reciboDe(cancelada, SERVICIOS_INICIALES, 'Rosa')).toMatchObject({
      numero: 'R-FX-0001-C',
      tipo: 'cancelacion',
      totalCentavos: 17_500,
      lineas: [{ tipo: 'cargo', montoCentavos: 17_500 }],
    })
    expect(reciboDe(cerrada({ estado: 'cancelada', cancelacion: { ...cancelada.cancelacion!, cargo: null } }), SERVICIOS_INICIALES, null)).toBeNull()
    expect(reciboDe(cerrada({ estado: 'finalizada' }), SERVICIOS_INICIALES, null)).toBeNull()
  })

  it('no lleva dirección ni teléfonos', () => {
    const texto = JSON.stringify(reciboDe(cerrada(), SERVICIOS_INICIALES, 'Rosa Méndez'))
    expect(texto).not.toMatch(/direccion|telefono|Méndez/)
  })
})
