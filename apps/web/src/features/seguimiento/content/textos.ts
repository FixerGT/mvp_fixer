import type { Estado } from '@fixer/domain'

/** Qué pasa en cada paso, dicho al cliente. */
export const DETALLE_PASO: Record<Exclude<Estado, 'cancelada'>, string> = {
  solicitada: 'Recibimos tu solicitud',
  cotizada: 'Te enviamos el precio',
  confirmada: 'Aceptaste la cotización',
  asignada: 'Asignamos a tu personal',
  en_curso: 'Están limpiando tu casa',
  finalizada: 'Terminó la limpieza',
  cerrada: 'Todo en orden',
}

/** Línea bajo el estado actual: qué sigue. */
export const SIGUIENTE_PASO: Record<Estado, string> = {
  solicitada: 'Estamos preparando tu cotización. Te escribimos por WhatsApp.',
  cotizada: 'Revisa el precio y acéptalo para agendar.',
  confirmada: 'Envía tu comprobante de pago para asignar a tu personal.',
  asignada: 'Tu personal llegará el día y turno que elegiste.',
  en_curso: 'Tu personal está en tu casa.',
  finalizada: 'Te llamaremos para confirmar que todo quedó bien.',
  cerrada: 'Gracias por confiar en Fixer.',
  cancelada: 'Esta solicitud ya no está activa.',
}

/** Persona asignada y confirmación de llegada con QR o PIN. */
export const LLEGADA = {
  titulo: 'Tu personal',
  cuandoLlegue: (nombre: string) => `Cuando llegue ${nombre}`,
  hoy: 'Llega hoy en tu turno. Te avisamos cuando vaya en camino.',
  enCamino: 'Te avisamos cuando vaya en camino.',
  instrucciones:
    'Muéstrale este código cuando llegue. Así confirmas que es la persona que enviamos y que estabas en casa. No lo compartas por teléfono.',
  qrEtiqueta: (nombre: string) => `Código QR para mostrarle a ${nombre} cuando llegue`,
  brillo: 'Si cuesta leerlo, sube el brillo de tu pantalla.',
  pinTitulo: 'PIN de respaldo',
  pinAyuda: 'Si el QR no se puede leer, díselo en persona.',
  bloqueada: 'Hubo varios intentos con un código incorrecto. Nuestro equipo te va a llamar.',
  otroDia: 'El código aparece aquí el día del servicio.',
  cargando: 'Buscando tu código…',
} as const

export const NO_ENCONTRADA = {
  titulo: 'No encontramos esta solicitud',
  texto: 'Revisa que el enlace esté completo. Si lo copiaste de WhatsApp, ábrelo desde ahí.',
  pedir: 'Pedir una limpieza',
} as const

export const PAGO = {
  titulo: 'Paga por transferencia',
  texto: 'Transfiere el monto y sube la foto o el PDF del comprobante.',
  ejemplo: 'Cuenta de ejemplo',
  elegir: 'Elegir archivo',
  cambiar: 'Cambiar archivo',
  formatos: 'JPG, PNG, WEBP o PDF. Máximo 5 MB.',
  demo: 'En esta demo el archivo no se guarda.',
  enviar: 'Enviar comprobante',
  enRevision: 'Recibimos tu comprobante. Lo estamos revisando.',
  verificado: 'Pago verificado. ¡Gracias!',
  rechazado: 'No pudimos verificar tu comprobante.',
  otro: 'Sube otro comprobante.',
  asignando: 'Pago verificado. Estamos asignando a tu personal.',
} as const

export const CANCELAR = {
  enlace: 'Cancelar solicitud',
  titulo: '¿Cancelar tu solicitud?',
  texto: 'Cuéntanos por qué. Así mejoramos.',
  motivo: 'Motivo',
  confirmar: 'Sí, cancelar',
  volver: 'No, volver',
} as const
