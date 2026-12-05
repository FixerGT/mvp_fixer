/** Marca que indica que el cliente llegó desde el panel (recorrido de la demo sin recargas). */
export const ORIGEN_PANEL = 'panel'

/** Ruta del seguimiento del cliente, abierta desde el detalle del panel. */
export const rutaClienteDesdePanel = (token: string) => `/s/${token}?desde=${ORIGEN_PANEL}`

/** Ruta del detalle de una solicitud en el panel. */
export const rutaDetallePanel = (id: string) => `/panel/solicitud/${id}`

/** ¿El valor del parámetro `desde` indica que se vino del panel? */
export const vieneDelPanel = (desde: string | null | undefined) => desde === ORIGEN_PANEL
