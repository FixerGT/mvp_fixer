/** Textos de recibos e historial. Tú, frases cortas. */

export const RECIBO = {
  titulo: 'Recibo',
  cancelacion: 'Recibo del cargo por cancelación',
  para: 'Para',
  servicio: 'Servicio',
  fecha: 'Fecha del servicio',
  atendio: 'Te atendió',
  emitido: 'Fecha del recibo',
  metodo: 'Pago',
  metodoPropina: 'Propina pagada con',
  verificado: (fecha: string) => `Verificamos tu pago el ${fecha}.`,
  concepto: 'Concepto',
  monto: 'Monto',
  incluido: 'Incluido',
  subtotal: 'Precio acordado',
  cargo: 'Cargo',
  total: 'Total',
  noEsFactura: 'Este recibo no es una factura. Si necesitas factura, escríbenos por WhatsApp.',
  imprimir: 'Imprimir o guardar PDF',
  volver: 'Volver al servicio',
  noHay: 'Este servicio todavía no tiene recibo',
  noHayTexto: 'El recibo aparece cuando el servicio termina y queda confirmado.',
  cargando: 'Cargando tu recibo…',
} as const

export const HISTORIAL = {
  titulo: 'Historial y recibos',
  casa: 'Casa',
  todas: 'Todas',
  estado: 'Mostrar',
  vacio: 'Nada por aquí',
  vacioTexto: 'Cambia los filtros o pide tu primera limpieza.',
  verRecibo: 'Ver recibo',
  verDetalle: 'Ver detalle',
  cargando: 'Cargando tu historial…',
  enlace: 'Historial y recibos',
} as const
