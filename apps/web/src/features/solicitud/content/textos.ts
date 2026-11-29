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

/** Con cuenta: el nombre y el teléfono ya los tenemos. */
export const TITULOS_PASO_CUENTA = {
  ...TITULOS_PASO,
  3: '¿Cuándo?',
} as const

export const AYUDA_PASO_CUENTA = {
  ...AYUDA_PASO,
  2: 'Elige una de tus direcciones o escribe otra.',
  3: 'Elige el día y el turno.',
} as const

export const DIRECCION_EN_SOLICITUD = {
  elegir: 'Tus direcciones',
  otra: 'Otra dirección',
  otraAyuda: 'Escríbela aquí.',
  guardar: 'Guardar en mis direcciones',
  guardarAyuda: 'La próxima vez solo la eliges.',
  alias: 'Nombre de la dirección',
  aliasAyuda: 'Por ejemplo: Casa, Oficina, Casa de mamá.',
} as const

/** Sin sesión, antes de pedir. */
export const PEDIR_ENTRAR = {
  titulo: 'Entra para pedir tu limpieza',
  texto: 'Usa tu número de WhatsApp. Te mandamos un código, sin contraseñas.',
  guardado: 'Lo que ya escribiste se queda guardado.',
  boton: 'Entrar con mi WhatsApp',
} as const

export const TUS_DATOS_CUENTA = {
  titulo: 'Te avisamos aquí',
  texto: (telefono: string) => `Te escribimos por WhatsApp al +502 ${telefono}.`,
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
  enlaceAyudaCuenta: 'También la encuentras en "Mis solicitudes" cuando entras con tu WhatsApp.',
  verSolicitud: 'Ver mi solicitud',
  misSolicitudes: 'Ir a mis solicitudes',
  otra: 'Pedir otra limpieza',
} as const
