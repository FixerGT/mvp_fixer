import type { Estado } from '@fixer/domain'

/** Qué pasa en cada paso, dicho al cliente. */
export const DETALLE_PASO: Record<Exclude<Estado, 'cancelada'>, string> = {
  solicitada: 'Recibimos tu solicitud',
  cotizada: 'Te enviamos el precio',
  confirmada: 'Aceptaste la cotización',
  asignada: 'Asignamos a tu personal',
  en_curso: 'Tu personal está en tu casa',
  finalizada: 'Revisa y confirma',
  en_disputa: 'Estamos revisando tu reclamo',
  cerrada: 'Todo en orden',
}

/** Línea bajo el estado actual: qué sigue. */
export const SIGUIENTE_PASO: Record<Estado, string> = {
  solicitada: 'Estamos preparando tu cotización. Te escribimos por WhatsApp.',
  cotizada: 'Revisa el precio y acéptalo para agendar.',
  confirmada: 'Envía tu comprobante de pago para asignar a tu personal.',
  asignada: 'Tu personal llegará el día y turno que elegiste.',
  en_curso: 'Tu personal está en tu casa.',
  finalizada: 'Confirma que todo quedó bien o cuéntanos si hubo un problema.',
  en_disputa: 'Nuestro equipo te contactará con una resolución.',
  cerrada: 'Gracias por confiar en Fixer.',
  cancelada: 'Esta solicitud ya no está activa.',
}

/** «Con ofertas»: mientras llegan las ofertas no hay cotización del equipo. */
export const CON_OFERTAS = {
  solicitada: 'Personas verificadas cerca te mandan su precio. Elige la que prefieras.',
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

/** Llegada de tu personal: QR y código de respaldo. */
export const LLEGADA = {
  titulo: 'Llegada',
  cuandoLlegue: (nombre: string) => `Cuando llegue ${nombre}`,
  instrucciones: 'Muéstrale este QR. Si no puede leerlo, díctale el código.',
  qrEtiqueta: (nombre: string) => `QR para confirmar que ${nombre} llegó a tu casa`,
  brillo: 'Si no lo lee, sube el brillo de tu pantalla.',
  codigoTitulo: 'Código de llegada',
  codigoAyuda: 'Dáselo solo a quien llegue a tu casa. Nuestro equipo nunca te lo pedirá.',
  otroDia: (nombre: string) =>
    `El día del servicio verás aquí un QR y un código para recibir a ${nombre}.`,
  sinNadie:
    'Si no habrá nadie en casa, no pasa nada: marcará su llegada con ubicación y foto, y te avisamos.',
  cargando: 'Cargando tu código…',
  bloqueada:
    'Por seguridad bloqueamos el código después de varios intentos. Te llamaremos para confirmar la llegada.',
} as const
