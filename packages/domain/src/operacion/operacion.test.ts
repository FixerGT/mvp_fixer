import { describe, expect, it } from 'vitest'
import { FIXO_CONFIG } from '../config/fixo.config'
import type { Cliente, Hogar } from '../hogar/tipos'
import { disponibilidadPorDefecto } from '../personal/disponibilidad'
import { crearSolicitud } from '../solicitud/maquina'
import type { Actor, Comprobante, Cotizacion, Proveedor, Solicitud } from '../solicitud/tipos'
import { armarCalendario, fechasDeVista, lunesDeLaSemana, rangoValido } from './calendario'
import { fichaCliente, puedeVerFichaCliente } from './ficha-cliente'
import { avisoParaReenviar, puedeReenviarAviso } from './reenviar-aviso'
import {
  calcularReporte,
  etiquetaPeriodo,
  filtroReporteValido,
  formatoDuracion,
  inicioDePeriodo,
  montoCobrado,
  rangoPorDefecto,
} from './reportes'

const AHORA = '2026-11-28T16:00:00.000Z'
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana López' }
const agente: Actor = { tipo: 'agente', id: 'u1', nombre: 'Lucía' }

function persona(id: string, nombre: string, activo = true): Proveedor {
  return {
    id,
    nombre,
    telefono: '55550000',
    municipios: ['mixco'],
    activo,
    foto: null,
    identidadVerificadaEn: null,
    reclamosPerdidos: 0,
  }
}
const rosa = persona('rosa', 'Rosa Méndez')
const carmen = persona('carmen', 'Carmen Xicará')
const ines = persona('ines', 'Inés Sin Turnos', false)

const cotizacion = (monto: number): Cotizacion => ({
  version: 1,
  montoCentavos: monto,
  detalle: '',
  creadaPor: agente,
  creadaEn: AHORA,
  vigente: true,
  aceptadaEn: AHORA,
})
const pagado: Comprobante = {
  nombreArchivo: 'p.jpg',
  tipoMime: 'image/jpeg',
  tamanoBytes: 10,
  subidoEn: AHORA,
  estado: 'verificado',
  motivoRechazo: null,
  revisadoPor: agente,
  revisadoEn: AHORA,
}

let n = 0
function sol(over: Partial<Solicitud> = {}): Solicitud {
  n++
  const s = crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: '2026-11-30',
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    { id: `s${n}`, codigo: `FX-${String(n).padStart(4, '0')}`, token: `t${n}` },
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
  return { ...s, ...over }
}

/** Pagada y asignada a `proveedorId` en `fecha`, asignada `minutos` después de pedirla. */
function asignada(proveedorId: string, fecha: string, turno: Solicitud['turno'], minutos = 120, monto = 350_00) {
  const base = sol({ fecha, turno, proveedorId, estado: 'asignada', cotizaciones: [cotizacion(monto)], comprobantes: [pagado] })
  const en = new Date(Date.parse(base.creadaEn) + minutos * 60_000).toISOString()
  return { ...base, historial: [...base.historial, { estado: 'asignada' as const, en, por: agente }] }
}

describe('calendario de despacho', () => {
  it('semana de lunes a domingo; vista de un día', () => {
    expect(lunesDeLaSemana('2026-12-02')).toBe('2026-11-30')
    expect(lunesDeLaSemana('2026-12-06')).toBe('2026-11-30')
    expect(fechasDeVista('2026-12-02', 'semana')).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ])
    expect(fechasDeVista('2026-12-02', 'dia')).toEqual(['2026-12-02'])
    expect(rangoValido('2026-11-30', '2026-12-06')).toBe(true)
    expect(rangoValido('2026-12-06', '2026-11-30')).toBe(false)
    expect(rangoValido('2026-01-01', '2026-03-01')).toBe(false)
  })

  it('personas en filas, turnos por día, lo asignado y lo que falta asignar', () => {
    const lunes = asignada('rosa', '2026-11-30', 'manana')
    const martes = asignada('rosa', '2026-12-01', 'tarde')
    const porAsignar = sol({ estado: 'confirmada', fecha: '2026-12-01', cotizaciones: [cotizacion(300_00)], comprobantes: [pagado] })
    const sinPago = sol({ estado: 'cotizada', fecha: '2026-12-02' })
    const cancelada = sol({ estado: 'cancelada', fecha: '2026-12-01' })
    const fuera = asignada('carmen', '2026-12-10', 'manana')
    const cal = armarCalendario(
      { desde: '2026-11-30', hasta: '2026-12-06' },
      {
        proveedores: [carmen, rosa, ines],
        solicitudes: [lunes, martes, porAsignar, sinPago, cancelada, fuera],
        disponibilidades: { carmen: { ...disponibilidadPorDefecto('carmen', ['mixco'], AHORA), enPausa: true } },
        hogaresVerificados: { h1: true },
      },
      FIXO_CONFIG,
    )
    expect(cal.fechas).toHaveLength(7)
    // Rosa primero (más servicios); la inactiva sin servicios no sale.
    expect(cal.filas.map((f) => f.proveedor.id)).toEqual(['rosa', 'carmen'])
    const filaRosa = cal.filas[0]!
    expect(filaRosa.celdas).toHaveLength(14)
    expect(filaRosa.total).toBe(2)
    expect(filaRosa.celdas.find((c) => c.fecha === '2026-12-01' && c.turno === 'tarde')!.servicios.map((s) => s.id)).toEqual([
      martes.id,
    ])
    // Domingo sin turnos por defecto; Carmen en pausa toda la semana.
    expect(filaRosa.celdas.filter((c) => c.fecha === '2026-12-06').every((c) => !c.trabaja)).toBe(true)
    expect(cal.filas[1]!.celdas.every((c) => !c.trabaja)).toBe(true)

    expect(cal.porAsignar.map((p) => p.solicitud.id)).toEqual([porAsignar.id, sinPago.id])
    expect(cal.porAsignar[0]!.listaParaAsignar).toBe(true)
    expect(cal.porAsignar[1]!.listaParaAsignar).toBe(false)
    expect(cal.porAsignar[1]!.motivo).toMatch(/confirmada/)
  })

  it('sin la casa verificada no queda lista para asignar', () => {
    const s = sol({ estado: 'confirmada', cotizaciones: [cotizacion(300_00)], comprobantes: [pagado] })
    const cal = armarCalendario({ desde: '2026-11-30', hasta: '2026-11-30' }, { proveedores: [rosa], solicitudes: [s] }, FIXO_CONFIG)
    expect(cal.porAsignar[0]!.listaParaAsignar).toBe(false)
    expect(cal.porAsignar[0]!.motivo).toMatch(/casa/)
  })
})

describe('reportes', () => {
  it('periodos por día, semana y mes con etiquetas', () => {
    expect(inicioDePeriodo('2026-12-02', 'semana')).toBe('2026-11-30')
    expect(inicioDePeriodo('2026-12-02', 'mes')).toBe('2026-12-01')
    expect(etiquetaPeriodo('2026-11-30', 'dia')).toMatch(/^lun 30 nov$/)
    expect(etiquetaPeriodo('2026-11-30', 'semana')).toBe('Semana del 30 nov')
    expect(etiquetaPeriodo('2026-11-01', 'mes')).toMatch(/^nov 2026$/)
    expect(rangoPorDefecto('dia', '2026-12-02')).toEqual({ desde: '2026-11-19', hasta: '2026-12-02', agrupacion: 'dia' })
    expect(rangoPorDefecto('semana', '2026-12-02')).toEqual({ desde: '2026-10-12', hasta: '2026-12-06', agrupacion: 'semana' })
    expect(rangoPorDefecto('mes', '2026-02-10')).toEqual({ desde: '2025-09-01', hasta: '2026-02-28', agrupacion: 'mes' })
    expect(filtroReporteValido({ desde: '2026-01-01', hasta: '2026-12-31', agrupacion: 'mes' })).toBe(true)
    expect(filtroReporteValido({ desde: '2026-12-31', hasta: '2026-01-01', agrupacion: 'mes' })).toBe(false)
  })

  it('ingresos, servicios, cancelaciones, reclamos, tiempo hasta asignar y calificación', () => {
    const a = asignada('rosa', '2026-11-30', 'manana', 60, 350_00)
    const b = asignada('rosa', '2026-12-01', 'manana', 180, 400_00)
    const sinPagar = sol({ fecha: '2026-12-01', estado: 'cotizada', cotizaciones: [cotizacion(500_00)] })
    const cerrada = {
      ...asignada('carmen', '2026-12-01', 'tarde', 120, 300_00),
      estado: 'cerrada' as const,
      evaluacion: { estrellas: 4 as const, comentario: '', creadaEn: '2026-12-01T23:00:00.000Z' },
    }
    const conReclamo = {
      ...asignada('carmen', '2026-12-02', 'manana', 0, 250_00),
      estado: 'en_disputa' as const,
      evaluacion: { estrellas: 5 as const, comentario: '', creadaEn: '2026-12-02T20:00:00.000Z' },
      disputa: { abiertaPor: cliente, en: '2026-12-02T20:00:00.000Z', motivo: 'incompleto' as const, detalle: '', resolucion: null },
    }
    // Cancelada el 1 de diciembre a las 11 p. m. de Guatemala (ya es día 2 en UTC).
    const cancelada = sol({
      fecha: '2026-12-03',
      estado: 'cancelada',
      cotizaciones: [cotizacion(999_00)],
      comprobantes: [pagado],
      cancelacion: { motivo: 'x', por: cliente, en: '2026-12-02T05:00:00.000Z', desdeEstado: 'confirmada' },
    })
    const r = calcularReporte([a, b, sinPagar, cerrada, conReclamo, cancelada], {
      desde: '2026-11-28',
      hasta: '2026-12-06',
      agrupacion: 'dia',
    })
    // Desde el sábado 28: ese día se pidieron y asignaron.
    expect(r.periodos).toHaveLength(9)
    const dia = (f: string) => r.periodos.find((p) => p.inicio === f)!
    expect(dia('2026-11-30')).toMatchObject({ ingresosCentavos: 350_00, servicios: 1, cancelaciones: 0 })
    expect(dia('2026-12-01')).toMatchObject({ ingresosCentavos: 700_00, servicios: 3, cancelaciones: 1 })
    expect(dia('2026-12-02')).toMatchObject({ ingresosCentavos: 250_00, servicios: 1, reclamos: 1 })
    expect(r.totales).toEqual({
      ingresosCentavos: 1300_00,
      servicios: 5,
      cancelaciones: 1,
      reclamos: 1,
      calificacionPromedio: 4.5,
      calificaciones: 2,
      minutosHastaAsignar: Math.round((60 + 180 + 120 + 0) / 4),
      asignadas: 4,
    })
    expect(montoCobrado(cancelada)).toBe(0)

    const porSemana = calcularReporte([a, b, cerrada], { desde: '2026-11-23', hasta: '2026-12-06', agrupacion: 'semana' })
    expect(porSemana.periodos.map((p) => [p.inicio, p.servicios])).toEqual([
      ['2026-11-23', 0],
      ['2026-11-30', 3],
    ])
  })

  it('sin datos: totales en cero y promedios vacíos', () => {
    const r = calcularReporte([], { desde: '2026-11-01', hasta: '2026-12-31', agrupacion: 'mes' })
    expect(r.periodos.map((p) => p.inicio)).toEqual(['2026-11-01', '2026-12-01'])
    expect(r.totales.calificacionPromedio).toBeNull()
    expect(r.totales.minutosHastaAsignar).toBeNull()
  })

  it('formato de duración', () => {
    expect(formatoDuracion(45)).toBe('45 min')
    expect(formatoDuracion(200)).toBe('3 h 20 min')
    expect(formatoDuracion(120)).toBe('2 h')
    expect(formatoDuracion(3000)).toBe('2 días 2 h')
    expect(formatoDuracion(1440)).toBe('1 día')
  })
})

describe('ficha del cliente', () => {
  const c: Cliente = { id: 'c1', nombre: 'Ana López', telefono: '55551234', correo: null, privacidadAceptadaEn: null }
  const casa: Hogar = {
    id: 'h1',
    clienteId: 'c1',
    alias: 'Casa',
    tipo: 'casa',
    habitaciones: 3,
    banos: 2,
    niveles: 1,
    mascotas: false,
    ubicacion: { municipioId: 'mixco', zona: 7 },
    privado: {
      direccion: '5a avenida 10-20',
      referencias: 'Portón negro',
      acceso: { tipo: 'directo', instrucciones: '' },
      coordenadas: { lat: 14.6, lng: -90.6 },
      personasDeConfianza: [],
    },
    archivada: false,
    creadaEn: AHORA,
    actualizadaEn: AHORA,
    verificacion: { metodo: 'llamada', por: agente, en: AHORA, nota: '' } as unknown as Hogar['verificacion'],
  }

  it('reúne historial, gasto, calificaciones, reclamos, favoritas y limpiezas fijas sin la dirección', () => {
    const cerrada = {
      ...asignada('rosa', '2026-11-30', 'manana', 60, 350_00),
      estado: 'cerrada' as const,
      evaluacion: { estrellas: 5 as const, comentario: 'Muy bien', etiquetas: ['Puntual'], creadaEn: AHORA },
      propina: { montoCentavos: 30_00, metodo: 'efectivo' as const, proveedorId: 'rosa', paraPersonalCentavos: 30_00, en: AHORA, pagadaAlPersonalEn: null },
    }
    const reclamo = {
      ...asignada('carmen', '2026-12-01', 'tarde', 60, 400_00),
      estado: 'en_disputa' as const,
      evaluacion: { estrellas: 2 as const, comentario: '', creadaEn: AHORA },
      disputa: { abiertaPor: cliente, en: AHORA, motivo: 'dano' as const, detalle: 'x', resolucion: null },
    }
    const cancelada = sol({ estado: 'cancelada', fecha: '2026-12-05' })
    const ajena = { ...asignada('rosa', '2026-12-01', 'manana'), clienteId: 'otro' }
    const f = fichaCliente({
      cliente: c,
      hogares: [casa],
      solicitudes: [cerrada, reclamo, cancelada, ajena],
      proveedores: [rosa, carmen],
      favoritas: [{ proveedorId: 'rosa', desde: AHORA, solicitudId: cerrada.id }],
      recurrencias: [],
    })
    expect(f.cliente).toEqual({
      id: 'c1',
      nombre: 'Ana López',
      telefono: '55551234',
      correo: null,
      porTelefono: false,
      privacidadPendiente: true,
    })
    expect(f.casas).toEqual([{ id: 'h1', alias: 'Casa', tipo: 'casa', municipioId: 'mixco', zona: 7, verificada: true }])
    expect(JSON.stringify(f)).not.toContain('5a avenida')
    expect(JSON.stringify(f)).not.toContain('14.6')
    expect(f.servicios.map((s) => s.codigo)).toEqual([cancelada.codigo, reclamo.codigo, cerrada.codigo])
    expect(f.resumen).toEqual({
      servicios: 3,
      terminados: 1,
      cancelados: 1,
      gastoTotalCentavos: 350_00 + 30_00 + 400_00,
      promedioDado: 3.5,
    })
    expect(f.calificaciones[0]).toMatchObject({ codigo: reclamo.codigo, estrellas: 2, personal: 'Carmen Xicará' })
    expect(f.reclamos).toEqual([
      { solicitudId: reclamo.id, codigo: reclamo.codigo, motivo: 'dano', en: AHORA, abierto: true, resultado: null },
    ])
    expect(f.favoritas).toEqual([{ proveedorId: 'rosa', nombre: 'Rosa Méndez', desde: AHORA }])
  })

  it('solo nuestro equipo la abre', () => {
    expect(puedeVerFichaCliente({ tipo: 'agente' })).toBe(true)
    expect(puedeVerFichaCliente({ tipo: 'admin' })).toBe(true)
    expect(puedeVerFichaCliente({ tipo: 'cliente' })).toBe(false)
    expect(puedeVerFichaCliente({ tipo: 'proveedor' })).toBe(false)
  })
})

describe('reenviar el aviso', () => {
  it('cotizada, asignada y por confirmar tienen aviso para el cliente; el resto no', () => {
    expect(avisoParaReenviar(sol({ estado: 'cotizada' }), null)?.tipo).toBe('cotizacion_lista')
    const a = avisoParaReenviar(asignada('rosa', '2026-11-30', 'manana'), 'Rosa Méndez')
    expect(a?.tipo).toBe('persona_asignada')
    expect(a?.destino).toEqual({ tipo: 'cliente', id: 'c1' })
    expect(a?.texto).toContain('Rosa')
    expect(a?.texto).not.toContain('Méndez')
    expect(avisoParaReenviar(sol({ estado: 'finalizada' }), null)?.tipo).toBe('todo_bien')
    expect(avisoParaReenviar(sol({ estado: 'solicitada' }), null)).toBeNull()
    expect(avisoParaReenviar(sol({ estado: 'cerrada' }), null)).toBeNull()
    expect(puedeReenviarAviso({ tipo: 'agente' })).toBe(true)
    expect(puedeReenviarAviso({ tipo: 'proveedor' })).toBe(false)
  })
})
