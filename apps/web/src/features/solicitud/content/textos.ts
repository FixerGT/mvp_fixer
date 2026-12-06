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
  precioSugerido: 'Escribe solo el monto, por ejemplo 300',
  notas: 'Las notas pueden tener hasta 300 letras',
}

/** Cómo se elige a la persona. Los nombres de los modos vienen del dominio (`ETIQUETA_MODO`). */
export const MODOS_TEXTO = {
  leyenda: '¿Cómo elegimos a la persona?',
  rapido: 'Te mandamos a la mejor persona disponible en tu zona. Precio de Fixer.',
  ofertas: 'Personas verificadas cerca te mandan su precio y tú eliges.',
  favorita: '¿Quién quieres que vaya?',
  favoritaAyuda: 'Se lo ofrecemos primero. Si no puede, va la mejor disponible.',
  cualquiera: 'La mejor disponible',
  precio: 'Precio que sugieres',
  precioAyuda: (min: string, max: string) => `Opcional. Entre ${min} y ${max}.`,
} as const

export const DETALLES_TEXTO = {
  repetir: '¿Se repite?',
  soloUnaVez: 'Solo esta vez',
  repetirAyuda: 'Cada visita se agenda sola unos días antes. La pausas o cancelas cuando quieras.',
  repetirDiaria:
    'Se agenda en el turno que elijas: mañana de 8:00 a 12:00 o tarde de 12:00 a 17:00. La pausas cuando quieras.',
  notas: 'Notas para quien llega',
  notasAyuda: 'Por ejemplo: «el perro es tranquilo» o «empezar por la cocina».',
  guardar: (alias: string) => `Guardar como la limpieza de siempre de ${alias}`,
  deSiempre: 'Usamos tu limpieza de siempre. Solo elige la fecha.',
} as const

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
