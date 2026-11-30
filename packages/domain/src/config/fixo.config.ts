/**
 * Decisiones de negocio PENDIENTES de confirmar con FIXO.
 * Todo lo que no está definido vive aquí, para cambiarlo sin tocar reglas ni pantallas.
 */
export interface FixoConfig {
  momentoPago: 'antes_de_asignar' | 'antes_de_cerrar'
  requisitosCierre: Array<'llamada_cierre' | 'pago_verificado'>
  cancelacion: { motivoObligatorio: boolean }
  retencionDpiDias: number
  clienteAcceso: 'enlace' | 'cuenta'
  horasConfirmacion: number
  retencionFotosDias: number
  radioLlegadaM: number
  /**
   * ¿Hay que verificar la casa (que existe y es del cliente) antes de asignar personal?
   * Se verifica una sola vez por casa: por llamada, foto por WhatsApp o un servicio anterior.
   */
  exigirHogarVerificado: boolean
  /** Cómo se confirma en persona que llegó la persona asignada. */
  llegada: {
    /** Formas de confirmar en persona: el QR que muestra el cliente y el código de 4 dígitos. */
    metodos: Array<'qr' | 'codigo'>
    /** Intentos fallidos (QR o código) antes de bloquear la confirmación en persona y avisar al equipo. */
    intentosMaximos: number
    /** ¿Puede el equipo registrar la llegada a mano (con motivo), el día del servicio? */
    permitirManual: boolean
  }
  metodosPago: Array<'transferencia' | 'tarjeta' | 'efectivo'>
  whatsapp: {
    modo: 'enlace' | 'api'
    numeroAtencion: string
  }
  camposProveedor: Array<'nombre' | 'telefono' | 'municipios' | 'experiencia' | 'disponibilidad'>
  transferencia: {
    banco: string
    tipoCuenta: string
    numero: string
    titular: string
    esEjemplo: boolean
  }
  /** Chat dentro de Fixer entre el cliente y la persona asignada (el equipo lee y media). */
  chat: {
    /** Horas que sigue abierto después de terminar el servicio. Luego queda solo de lectura. */
    horasTrasServicio: number
    /** Largo máximo de un mensaje. */
    maxCaracteres: number
    /** Mensajes por minuto que puede enviar una misma persona (contra abuso). */
    mensajesPorMinuto: number
    /**
     * Días que se guardan los mensajes después de cerrar el chat, como evidencia para reclamos.
     * PENDIENTE de Edgar: la propuesta es 90 días.
     */
    retencionDias: number
    /** ¿Sigue abierto mientras hay un reclamo sin resolver, para que el equipo medie? */
    abiertoDuranteReclamo: boolean
  }
}

export const FIXO_CONFIG: FixoConfig = {
  momentoPago: 'antes_de_asignar',
  requisitosCierre: ['pago_verificado'],
  cancelacion: { motivoObligatorio: true },
  retencionDpiDias: 30,
  clienteAcceso: 'cuenta',
  horasConfirmacion: 24,
  retencionFotosDias: 30,
  radioLlegadaM: 150,
  exigirHogarVerificado: true,
  llegada: { metodos: ['qr', 'codigo'], intentosMaximos: 5, permitirManual: true },
  metodosPago: ['transferencia', 'tarjeta', 'efectivo'],
  whatsapp: { modo: 'enlace', numeroAtencion: '30003380' },
  camposProveedor: ['nombre', 'telefono', 'municipios', 'experiencia', 'disponibilidad'],
  transferencia: {
    banco: 'Banco de ejemplo',
    tipoCuenta: 'Monetaria',
    numero: '000-000000-0',
    titular: 'Cuenta de ejemplo',
    esEjemplo: true,
  },
  chat: {
    horasTrasServicio: 24,
    maxCaracteres: 1000,
    mensajesPorMinuto: 20,
    retencionDias: 90,
    abiertoDuranteReclamo: true,
  },
}