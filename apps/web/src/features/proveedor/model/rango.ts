import { hoyEnGuatemala, sumarDias } from '@fixer/domain'

/** Rango de fechas (día en hora de Guatemala) para listar servicios del proveedor. */
export function rangoServiciosProveedor(ahora: Date = new Date()): { desde: string; hasta: string } {
  const desde = hoyEnGuatemala(ahora)
  return { desde, hasta: sumarDias(desde, 14) }
}
