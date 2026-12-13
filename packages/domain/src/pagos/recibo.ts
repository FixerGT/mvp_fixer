import type { ServicioCatalogo } from '../catalogo/servicios'
import { ADICIONALES, tarifaDelDia } from '../catalogo/tarifario'
import { estimarServicio } from '../hogar/estimacion'
import type { MetodoPago, Solicitud } from '../solicitud/tipos'
import type { Centavos } from '../util/dinero'

/**
 * Recibo del cliente: comprobante de lo que pagó, con desglose. No es factura (FEL pendiente de
 * Edgar, pregunta §2.4). Solo lleva lo necesario: código, fechas, conceptos, montos, método de
 * pago y el nombre de pila de quien hizo el servicio. Sin dirección ni teléfonos.
 */

export type TipoLinea = 'servicio' | 'extra' | 'ajuste' | 'descuento' | 'propina' | 'cargo'

export interface LineaRecibo {
  tipo: TipoLinea
  concepto: string
  cantidad: number
  /** null = incluido en el precio acordado (sin precio propio en el catálogo). */
  montoCentavos: Centavos | null
}

export interface Recibo {
  /** "R-FX-0001" o "R-FX-0001-C" si es un cargo por cancelación. */
  numero: string
  codigo: string
  tipo: 'servicio' | 'cancelacion'
  fechaServicio: string
  turno: Solicitud['turno']
  /** Cuándo quedó firme (confirmación, cierre o cancelación). */
  emitidoEn: string
  lineas: LineaRecibo[]
  /** Precio acordado del servicio (o el cargo, si se canceló). */
  subtotalCentavos: Centavos
  propinaCentavos: Centavos
  totalCentavos: Centavos
  metodoPago: MetodoPago
  metodoPropina: MetodoPago | null
  /** Cuándo verificamos el pago. null con efectivo o si aún no se verificó. */
  pagoVerificadoEn: string | null
  /** Nombre de pila de quien hizo el servicio. */
  personal: string | null
  esFactura: false
}

export const ETIQUETA_METODO_PAGO: Record<MetodoPago, string> = {
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  efectivo: 'Efectivo',
}

const pila = (nombre: string | null | undefined) => nombre?.trim().split(/\s+/)[0] || null

function precioAcordado(s: Solicitud): Centavos | null {
  const c = s.cotizaciones.find((x) => x.vigente && x.aceptadaEn) ?? [...s.cotizaciones].reverse().find((x) => x.aceptadaEn)
  return c ? c.montoCentavos : null
}

/** Conceptos del servicio. Si alguno no tiene precio propio, todos van «incluidos». */
/** Precio de un adicional en la tarifa del día del servicio (domingo cuesta más). */
function precioExtra(sv: ServicioCatalogo, fecha: string): number {
  const a = ADICIONALES.find((x) => `extra-${x.id}` === sv.id)
  return a ? a.precio[tarifaDelDia(fecha)] : (sv.precioDesdeCentavos ?? 0)
}

function lineasServicio(
  s: Solicitud,
  servicios: readonly ServicioCatalogo[],
  acordado: Centavos,
): LineaRecibo[] {
  // Con precio del tarifario, el recibo muestra las líneas guardadas al aceptar: no se recalcula.
  const guardada = [...s.cotizaciones].reverse().find((x) => x.aceptadaEn && x.lineas?.length)
  if (guardada?.lineas) {
    return guardada.lineas.map((l, i) => ({
      tipo: i === 0 ? ('servicio' as const) : ('extra' as const),
      concepto: l.concepto,
      cantidad: l.cantidad,
      montoCentavos: l.montoCentavos,
    }))
  }
  const lineas: LineaRecibo[] = []
  for (const item of s.items) {
    const sv = servicios.find((x) => x.id === item.servicioId)
    if (!sv) continue
    const monto =
      sv.tipo === 'base'
        ? estimarServicio(s.hogarSnapshot, sv, s.fecha).montoDesdeCentavos
        : sv.precioDesdeCentavos == null
          ? null
          : precioExtra(sv, s.fecha) * item.cantidad
    lineas.push({
      tipo: sv.tipo === 'base' ? 'servicio' : 'extra',
      concepto: sv.nombre,
      cantidad: item.cantidad,
      montoCentavos: monto == null ? null : monto * (sv.tipo === 'base' ? item.cantidad : 1),
    })
  }
  if (lineas.length === 0) {
    return [{ tipo: 'servicio', concepto: 'Servicio de limpieza', cantidad: 1, montoCentavos: acordado }]
  }
  if (lineas.some((l) => l.montoCentavos == null)) {
    // Sin precio por concepto: el precio acordado va en el servicio y los extras, incluidos.
    return lineas.map((l) => ({ ...l, montoCentavos: l.tipo === 'servicio' ? acordado : null }))
  }
  const suma = lineas.reduce((t, l) => t + (l.montoCentavos ?? 0), 0)
  const diferencia = acordado - suma
  if (diferencia !== 0) {
    lineas.push({
      tipo: diferencia < 0 ? 'descuento' : 'ajuste',
      concepto: diferencia < 0 ? 'Descuento' : 'Ajuste de la cotización',
      cantidad: 1,
      montoCentavos: diferencia,
    })
  }
  return lineas
}

/**
 * Recibo de un servicio cerrado, o del cargo por cancelar tarde. null si no corresponde
 * (servicio en curso, sin precio acordado o cancelado sin cargo).
 */
export function reciboDe(
  s: Solicitud,
  servicios: readonly ServicioCatalogo[],
  nombrePersonal: string | null,
): Recibo | null {
  const comprobante = s.comprobantes.at(-1)
  const pagoVerificadoEn = comprobante?.estado === 'verificado' ? comprobante.revisadoEn : null
  const personal = pila(nombrePersonal)

  if (s.estado === 'cancelada') {
    const cargo = s.cancelacion?.cargo?.cargoCentavos ?? 0
    if (!s.cancelacion || cargo <= 0) return null
    return {
      numero: `R-${s.codigo}-C`,
      codigo: s.codigo,
      tipo: 'cancelacion',
      fechaServicio: s.fecha,
      turno: s.turno,
      emitidoEn: s.cancelacion.en,
      lineas: [{ tipo: 'cargo', concepto: 'Cargo por cancelación tardía', cantidad: 1, montoCentavos: cargo }],
      subtotalCentavos: cargo,
      propinaCentavos: 0,
      totalCentavos: cargo,
      metodoPago: s.metodoPago,
      metodoPropina: null,
      pagoVerificadoEn,
      personal: null,
      esFactura: false,
    }
  }

  if (s.estado !== 'cerrada') return null
  const acordado = precioAcordado(s)
  if (acordado == null) return null
  const propina = s.propina?.montoCentavos ?? 0
  const lineas = lineasServicio(s, servicios, acordado)
  if (propina > 0) {
    lineas.push({ tipo: 'propina', concepto: personal ? `Propina para ${personal}` : 'Propina', cantidad: 1, montoCentavos: propina })
  }
  const emitidoEn =
    s.verificacion.confirmacion?.en ?? s.disputa?.resolucion?.en ?? [...s.historial].reverse().find((h) => h.estado === 'cerrada')?.en ?? s.actualizadaEn
  return {
    numero: `R-${s.codigo}`,
    codigo: s.codigo,
    tipo: 'servicio',
    fechaServicio: s.fecha,
    turno: s.turno,
    emitidoEn,
    lineas,
    subtotalCentavos: acordado,
    propinaCentavos: propina,
    totalCentavos: acordado + propina,
    metodoPago: s.metodoPago,
    metodoPropina: s.propina?.metodo ?? null,
    pagoVerificadoEn,
    personal,
    esFactura: false,
  }
}
