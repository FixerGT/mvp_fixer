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
  retencionDpiDias: 30,
  clienteAcceso: 'enlace',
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
