/** Textos de «Con ofertas» y «Fixer elige». Tú, frases cortas. */

export const OFERTAS_CLIENTE = {
  titulo: 'Ofertas para tu limpieza',
  esperando: 'Todavía no llegan ofertas. Te avisamos en cuanto llegue la primera.',
  hasta: (cuando: string) => `Recibes ofertas hasta el ${cuando}.`,
  elegir: (nombre: string, monto: string) => `Elegir a ${nombre} por ${monto}`,
  eligeUna: 'Elige una oferta',
  elegida: 'Elegiste esta oferta',
  despues: 'Después te mostramos cómo pagar.',
  nadie: 'Nadie ofertó a tiempo. Nuestro equipo te escribe para ayudarte.',
  pasar: 'Que Fixer elija por mí',
  pasarAyuda: 'Te mandamos a la mejor persona disponible con precio de Fixer.',
  vence: (cuando: string) => `Vale hasta el ${cuando}`,
} as const

export const ESTADO_OFERTA = {
  vigente: 'Vigente',
  vencida: 'Vencida',
  retirada: 'Retirada',
  elegida: 'Elegida',
  descartada: 'No elegida',
} as const

export const TRABAJOS = {
  titulo: 'Trabajos cerca',
  vacio: 'No hay trabajos cerca por ahora',
  vacioTexto: 'Cuando alguien de tus zonas publique una limpieza, la verás aquí.',
  sinDireccion: 'La dirección exacta la ves cuando te asignen.',
  sugerido: (monto: string) => `El cliente sugiere ${monto}`,
  hasta: (cuando: string) => `Recibe ofertas hasta el ${cuando}`,
  ofertar: 'Mandar oferta',
  otraOferta: 'Mandar otra oferta',
  monto: 'Tu precio',
  comentario: 'Mensaje para el cliente',
  comentarioAyuda: 'Opcional. Por ejemplo: «llevo mis productos».',
  neto: (monto: string) => `Recibes ${monto} después de la comisión de Fixer.`,
  enviar: 'Enviar oferta',
  retirar: 'Retirar oferta',
  tuOferta: (monto: string) => `Tu oferta: ${monto}`,
  teEligieron: 'Te eligieron. Te asignamos en cuanto el cliente pague.',
  enviada: 'Oferta enviada.',
  retirada: 'Retiraste tu oferta.',
} as const

export const OFRECIMIENTO = {
  titulo: 'Te ofrecemos',
  texto: 'Fixer te eligió para esta limpieza. Responde antes de que venza.',
  vence: (cuando: string) => `Responde antes del ${cuando}`,
  aceptar: 'Aceptar',
  noPuedo: 'No puedo',
  motivo: '¿Por qué no puedes?',
  motivoAyuda: 'Opcional. Nos ayuda a ofrecerte mejores trabajos.',
  confirmarNo: 'Rechazar',
  volver: 'Volver',
  aceptado: 'Listo, el servicio es tuyo.',
  rechazado: 'Gracias por avisar. Se lo ofrecemos a otra persona.',
} as const

export const PERSONA = {
  favorita: 'Tu favorita',
  marcar: 'Guardar como favorita',
  quitar: 'Quitar de favoritas',
  marcada: (nombre: string) => `${nombre} es tu favorita. Te la ofrecemos primero la próxima vez.`,
  cambiar: 'Pedir otra persona',
  cambiarTitulo: '¿Por qué quieres otra persona?',
  cambiarTexto: 'Buscamos a alguien más para la misma fecha y turno.',
  cambiarMotivo: 'Motivo',
  cambiarEnviar: 'Pedir cambio',
  cambiarVolver: 'Volver',
  cambioPedido: 'Pediste otra persona. Te avisamos cuando la tengamos.',
} as const
