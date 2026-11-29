import {
  comprobanteActual,
  llamadaValida,
  puede,
  type FixoConfig,
  type Solicitud,
  type TipoActor,
} from '@fixer/domain'

/** La siguiente acción lógica: define el único botón principal de la vista. */
export type Paso =
  | 'cotizar'
  | 'verificar_comprobante'
  | 'verificar_direccion'
  | 'asignar'
  /** Asignada: se espera que la persona confirme su llegada con el código del cliente. */
  | 'llegada'
  | 'finalizar'
  | 'registrar_llamada'
  | 'cerrar'
  /** Lo siguiente depende del cliente: escribirle por WhatsApp. */
  | 'whatsapp'

export function siguientePaso(s: Solicitud, actor: TipoActor, config: FixoConfig): Paso | null {
  if (s.estado === 'cerrada' || s.estado === 'cancelada') return null
  const ok = (t: Parameters<typeof puede>[1]) => puede(s, t, actor, config).ok
  if (ok('verificar_comprobante')) return 'verificar_comprobante'
  if (s.estado === 'solicitada' && ok('cotizar')) return 'cotizar'
  if (s.estado === 'confirmada') {
    const asignar = puede(s, 'asignar', actor, config)
    if (asignar.ok) return 'asignar'
    if (asignar.error.codigo === 'DIRECCION_SIN_VERIFICAR' && ok('verificar_direccion'))
      return 'verificar_direccion'
  }
  if (s.estado === 'asignada') return 'llegada'
  if (ok('finalizar')) return 'finalizar'
  if (s.estado === 'finalizada' && !llamadaValida(s) && ok('registrar_llamada'))
    return 'registrar_llamada'
  if (ok('cerrar')) return 'cerrar'
  return 'whatsapp'
}

/** Sección de la vista donde se hace el paso (para saltar con un enlace). */
export const SECCION_DEL_PASO: Partial<Record<Paso, string>> = {
  cotizar: 'cotizacion',
  verificar_comprobante: 'pago',
  verificar_direccion: 'direccion',
  asignar: 'asignacion',
  llegada: 'llegada',
  registrar_llamada: 'cierre',
}

/** Explicación corta del paso, para el equipo. */
export function describirPaso(paso: Paso | null, s: Solicitud): string {
  switch (paso) {
    case null:
      return s.estado === 'cerrada'
        ? 'Solicitud cerrada. No hay nada pendiente.'
        : 'Solicitud cancelada.'
    case 'cotizar':
      return 'Envía la cotización al cliente.'
    case 'verificar_comprobante':
      return 'Revisa el comprobante de pago: verifícalo o recházalo con motivo.'
    case 'asignar':
      return 'Asigna a una persona disponible para la fecha y turno.'
    case 'verificar_direccion':
      return 'Confirma que la dirección existe: por llamada, con una foto por WhatsApp o por un servicio anterior.'
    case 'llegada':
      return s.llegada?.bloqueada
        ? 'El código de llegada se bloqueó por intentos fallidos. Llama al cliente y, si confirma, registra la llegada a mano.'
        : 'Esperando a que la persona llegue y confirme con el QR o el PIN del cliente.'
    case 'finalizar':
      return 'La persona asignada marca «Terminé» desde su teléfono. Si no puede, márcalo tú como finalizado.'
    case 'registrar_llamada':
      return s.llamadaCierre?.resultado === 'no_contesta'
        ? 'El cliente no contestó. Vuelve a llamar y registra el resultado.'
        : 'Llama al cliente y registra cómo le fue.'
    case 'cerrar':
      return 'Todo listo: cierra la solicitud.'
    case 'whatsapp': {
      if (s.estado === 'cotizada')
        return 'Esperando que el cliente acepte la cotización. Puedes recordárselo por WhatsApp.'
      const c = comprobanteActual(s)
      if (!c || c.estado === 'rechazado')
        return 'Falta el comprobante de pago del cliente. Pídeselo por WhatsApp o regístralo si ya te lo mandó.'
      return 'Escríbele al cliente por WhatsApp para dar seguimiento.'
    }
  }
}
