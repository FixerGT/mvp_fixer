/**
 * Decisiones de negocio PENDIENTES de confirmar con FIXO.
 * Todo lo que no está definido vive aquí, para cambiarlo sin tocar reglas ni pantallas.
 * En la fase 2 esto se lee desde la tabla `configuracion`.
 */
export interface FixoConfig {
  /** ¿El cliente paga antes de asignar al personal, o después del servicio (antes del cierre)? */
  momentoPago: 'antes_de_asignar' | 'antes_de_cerrar'
  /** Qué se exige para pasar a "cerrada". */
  requisitosCierre: Array<'llamada_cierre' | 'pago_verificado'>
  /** El requerimiento: se puede cancelar en cualquier momento antes de "en curso". */
  cancelacion: { motivoObligatorio: boolean }
  /** ¿Hay que verificar la dirección (que existe y es del cliente) antes de asignar personal? */
  exigirDireccionVerificada: boolean
  /** Cómo se confirma que llegó la persona asignada y que el cliente estaba. */
  llegada: {
    /** Métodos permitidos. Propuesta de plataforma: QR, con PIN como respaldo. */
    metodos: Array<'qr' | 'pin'>
    /** Intentos fallidos antes de bloquear el código y avisar al equipo. */
    intentosMaximos: number
    /** ¿Puede el equipo registrar la llegada a mano (con motivo)? */
    permitirManual: boolean
  }
  /** ¿Se le pide al cliente el tamaño aproximado de la casa? (rangos, opcional) */
  pedirTamano: boolean
  /** Cuántos días se guarda el DPI antes de borrarse. */
  retencionDpiDias: number
  /** El cliente entra con enlace privado o con cuenta. */
  clienteAcceso: 'enlace' | 'cuenta'
  whatsapp: {
    /** 'enlace' = botón wa.me con mensaje prellenado. 'api' = notificaciones automáticas (fuera del MVP). */
    modo: 'enlace' | 'api'
    /** Número de atención de FIXO, 8 dígitos, sin código de país. */
    numeroAtencion: string
  }
  /** Datos del personal que se guardan (pendiente: FIXO confirma la lista final). */
  camposProveedor: Array<'nombre' | 'telefono' | 'municipios' | 'experiencia' | 'disponibilidad'>
  /** Datos de transferencia. Valores de EJEMPLO hasta que FIXO confirme qué se muestra y cuándo. */
  transferencia: {
    banco: string
    tipoCuenta: string
    numero: string
    titular: string
    esEjemplo: boolean
  }
}

export const FIXO_CONFIG: FixoConfig = {
  momentoPago: 'antes_de_asignar',
  requisitosCierre: ['llamada_cierre', 'pago_verificado'],
  cancelacion: { motivoObligatorio: true },
  exigirDireccionVerificada: true,
  llegada: { metodos: ['qr', 'pin'], intentosMaximos: 5, permitirManual: true },
  pedirTamano: true,
  retencionDpiDias: 30,
  clienteAcceso: 'cuenta',
  whatsapp: { modo: 'enlace', numeroAtencion: '30003380' },
  camposProveedor: ['nombre', 'telefono', 'municipios', 'experiencia', 'disponibilidad'],
  transferencia: {
    banco: 'Banco de ejemplo',
    tipoCuenta: 'Monetaria',
    numero: '000-000000-0',
    titular: 'Cuenta de ejemplo',
    esEjemplo: true,
  },
}
