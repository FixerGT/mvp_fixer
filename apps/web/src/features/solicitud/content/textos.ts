/** Textos del asistente para pedir una limpieza. Tú, frases cortas, sin tecnicismos. */

export const TITULOS_PASO = {
  1: '¿Qué limpieza necesitas?',
  2: '¿Dónde?',
  3: '¿Cuándo y quién?',
} as const

export const AYUDA_PASO = {
  1: 'Elige una. Te confirmamos el precio antes de agendar.',
  2: 'Con esto calculamos el precio de tu limpieza.',
  3: 'Te escribimos a este número por WhatsApp.',
} as const

/** Mensajes para campos que el esquema del dominio no explica por sí solo. */
export const MENSAJES_CAMPO: Record<string, string> = {
  servicioId: 'Elige un tipo de limpieza',
  municipioId: 'Elige tu municipio',
  zona: 'Elige tu zona',
  turno: 'Elige un turno',
  'inmueble.tipo': 'Elige casa o apartamento',
  'inmueble.habitaciones': 'Revisa el número de habitaciones',
  'inmueble.banos': 'Revisa el número de baños',
  'inmueble.niveles': 'Revisa el número de niveles',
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
