/** Textos del asistente para pedir una limpieza. Tú, frases cortas, sin tecnicismos. */

export const TITULOS_PASO = {
  1: '¿En qué casa?',
  2: '¿Qué limpieza necesitas?',
  3: '¿Cuándo y cómo pagas?',
  4: 'Revisa y envía',
} as const

export const AYUDA_PASO = {
  1: 'Elige una de tus casas guardadas o agrega otra.',
  2: 'Elige el servicio base y los extras que quieras.',
  3: 'Fecha, turno, quién abre y forma de pago.',
  4: 'Confirma que todo está bien antes de enviar.',
} as const

/** Mensajes para campos que el esquema del dominio no explica por sí solo. */
export const MENSAJES_CAMPO: Record<string, string> = {
  hogarId: 'Elige una casa',
  items: 'Elige un servicio de limpieza',
  turno: 'Elige un turno',
  fechaVacia: 'Elige una fecha',
  fechaPasada: 'Elige una fecha desde mañana',
}

export const PRECIO_SEGUN_CASA = 'Precio según tu casa'

export const PRIVACIDAD = {
  etiqueta: 'Acepto el aviso de privacidad',
  detalle:
    'Usamos tu nombre, teléfono y dirección solo para cotizar, agendar y dar seguimiento a tu limpieza.',
  enlace: 'Leer el aviso',
} as const

export const EXITO = {
  titulo: '¡Listo! Recibimos tu solicitud',
  precio: 'Te confirmaremos el precio por WhatsApp',
  enlaceTitulo: 'Tu enlace privado',
  enlaceAyuda: 'Guárdalo. Ahí ves el estado, aceptas el precio y envías tu comprobante.',
  verSolicitud: 'Ver mi solicitud',
  otra: 'Pedir otra limpieza',
} as const
