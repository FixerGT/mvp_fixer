/** Rango de fechas ISO (día) para listar servicios del proveedor. */
export function rangoServiciosProveedor(): { desde: string; hasta: string } {
  const desde = new Date()
  const hasta = new Date()
  hasta.setDate(hasta.getDate() + 14)
  return {
    desde: desde.toISOString().slice(0, 10),
    hasta: hasta.toISOString().slice(0, 10),
  }
}