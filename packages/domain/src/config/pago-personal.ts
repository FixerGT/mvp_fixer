import type { Centavos } from '../util/dinero'
import type { Adicional, PaqueteId } from '../catalogo/tarifario'

/**
 * Lo que se le paga a la persona por cada servicio (pago semanal, los lunes). La BC define solo que
 * el domingo paga +50 %. PENDIENTE de Edgar: los montos por paquete y adicional; mientras sean
 * `null` no se puede aprobar una liquidación.
 */
export interface PagoPersonal {
  paquetes: Record<PaqueteId, Centavos | null>
  adicionales: Record<Adicional['id'], Centavos | null>
  /** El domingo se paga el monto por este factor (BC: +50 %). */
  multiplicadorDomingo: number
}

export const PAGO_PERSONAL_POR_DEFECTO: PagoPersonal = {
  paquetes: { 'cocina-banos': null, express: null, esencial: null },
  adicionales: { cuarto: null, bano: null, patio: null, mascotas: null },
  multiplicadorDomingo: 1.5,
}
