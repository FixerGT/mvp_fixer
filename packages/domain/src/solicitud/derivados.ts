import { ivaIncluido, TARIFARIO_VIGENTE, type Tarifario } from '../catalogo/tarifario'
import { facturaPendiente, type Factura } from '../facturacion/factura'
import { nuevoCredito, type Credito, type UsoCredito } from '../pagos/creditos'
import { estaPagado } from '../pagos/pago'
import { creditoDeCancelacion } from './cancelacion'
import type { Solicitud } from './tipos'

/**
 * Lo que una transición crea o cambia FUERA de la solicitud. `aplicar()` es puro y solo devuelve la
 * solicitud nueva; el repositorio (mock o API) llama a esto para saber qué más guardar: el crédito
 * de una cancelación, el saldo gastado de los créditos y la factura pendiente al cobrar.
 */
export interface Derivados {
  creditosNuevos: Credito[]
  usosCredito: UsoCredito[]
  factura: Factura | null
}

export function derivadosDeTransicion(
  antes: Solicitud,
  despues: Solicitud,
  evento: { despues?: Record<string, unknown> | null },
  o: {
    ahora: string
    generarId: () => string
    datosFactura: { nit: string; nombre: string } | null
    yaTieneFactura: boolean
    tarifario?: Tarifario
  },
): Derivados {
  const salida: Derivados = { creditosNuevos: [], usosCredito: [], factura: null }

  if (despues.estado === 'cancelada' && antes.estado !== 'cancelada') {
    const c = creditoDeCancelacion(despues)
    if (c)
      salida.creditosNuevos.push(
        nuevoCredito(
          { id: o.generarId(), clienteId: despues.clienteId, montoCentavos: c.montoCentavos, origen: c.origen, solicitudOrigenId: despues.id, diasVigencia: c.diasVigencia },
          o.ahora,
        ),
      )
  }

  const usos = (evento.despues as { creditoAplicado?: { usos?: UsoCredito[] } } | null | undefined)?.creditoAplicado?.usos
  if (usos?.length) salida.usosCredito = usos

  // La compensación por tardanza que elige el cliente se da como crédito (el descuento) o se reembolsa.
  if (despues.compensacion?.opcion === 'descuento_10' && antes.compensacion?.opcion !== 'descuento_10' && despues.compensacion.montoCentavos > 0)
    salida.creditosNuevos.push(
      nuevoCredito({ id: o.generarId(), clienteId: despues.clienteId, montoCentavos: despues.compensacion.montoCentavos, origen: 'compensacion', solicitudOrigenId: despues.id }, o.ahora),
    )

  // Factura pendiente cuando el pago queda hecho (una sola por solicitud).
  if (despues.pago && estaPagado(despues.pago) && !(antes.pago && estaPagado(antes.pago)) && !o.yaTieneFactura) {
    const total = despues.cotizaciones.find((c) => c.vigente)?.montoCentavos ?? 0
    const d = o.datosFactura ?? { nit: 'CF', nombre: 'Consumidor final' }
    if (total > 0)
      salida.factura = facturaPendiente({
        id: o.generarId(),
        solicitudId: despues.id,
        nit: d.nit,
        nombre: d.nombre,
        montoCentavos: total,
        ivaCentavos: ivaIncluido(total, o.tarifario ?? TARIFARIO_VIGENTE),
        ahora: o.ahora,
      })
  }
  return salida
}

/** Gasta de cada crédito lo que usó el cobro. Nunca deja saldo negativo. */
export function gastarCreditos(creditos: readonly Credito[], usos: readonly UsoCredito[]): Credito[] {
  return creditos.map((c) => {
    const u = usos.filter((x) => x.creditoId === c.id).reduce((a, x) => a + x.centavos, 0)
    return u ? { ...c, saldoCentavos: Math.max(0, c.saldoCentavos - u) } : c
  })
}
