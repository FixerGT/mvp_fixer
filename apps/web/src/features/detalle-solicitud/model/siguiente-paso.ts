import {
  comprobanteActual,
  modoDe,
  puede,
  type FixoConfig,
  type Solicitud,
  type TipoActor,
} from '@fixer/domain'

/** La siguiente acción lógica: define el único botón principal de la vista. */
export type Paso =
  | 'cotizar'
  | 'verificar_comprobante'
  | 'asignar'
  /** La casa no está verificada y sin eso no se asigna (configurable). */
  | 'verificar_hogar'
  /** La confirmación en persona se bloqueó: llamar al cliente y registrar la llegada a mano. */
  | 'llegada_manual'
  | 'resolver_disputa'
  | 'registrar_llamada'
  /** «Con ofertas» y nadie ofertó: el equipo la pasa a «Fixer elige». */
  | 'pasar_a_rapido'
  /** «Con ofertas»: el cliente está recibiendo ofertas o eligiendo. */
  | 'esperar_ofertas'
  /** Lo siguiente depende del cliente: escribirle por WhatsApp. */
  | 'whatsapp'

/**
 * `casa.verificada`: si la casa de la solicitud ya está verificada (undefined mientras carga).
 */
export function siguientePaso(
  s: Solicitud,
  actor: TipoActor,
  config: FixoConfig,
  casa: { verificada?: boolean } = {},
): Paso | null {
  if (s.estado === 'cerrada' || s.estado === 'cancelada') return null
  const extra = casa.verificada === undefined ? {} : { hogarVerificado: casa.verificada }
  const ok = (t: Parameters<typeof puede>[1]) => puede(s, t, actor, config, extra).ok
  const esEquipo = actor === 'agente' || actor === 'admin'
  if (s.estado === 'en_disputa' && ok('resolver_disputa')) return 'resolver_disputa'
  if (ok('verificar_comprobante')) return 'verificar_comprobante'
  if (s.estado === 'solicitada' && modoDe(s) === 'ofertas') {
    if (s.publicacion?.resultado === 'sin_ofertas' && ok('pasar_a_rapido')) return 'pasar_a_rapido'
    return 'esperar_ofertas'
  }
  if (s.estado === 'solicitada' && ok('cotizar')) return 'cotizar'
  // Mientras el cliente acepta y paga, conviene verificar la casa: sin eso no se asigna.
  if (
    esEquipo &&
    config.exigirHogarVerificado &&
    casa.verificada === false &&
    (s.estado === 'cotizada' || s.estado === 'confirmada')
  )
    return 'verificar_hogar'
  if (s.estado === 'confirmada' && ok('asignar')) return 'asignar'
  if (s.estado === 'asignada' && s.verificacion?.bloqueada && ok('registrar_llegada_manual'))
    return 'llegada_manual'
  return 'whatsapp'
}

/** Sección de la vista donde se hace el paso (para saltar con un enlace). */
export const SECCION_DEL_PASO: Partial<Record<Paso, string>> = {
  cotizar: 'cotizacion',
  verificar_comprobante: 'pago',
  asignar: 'asignacion',
  verificar_hogar: 'casa',
  pasar_a_rapido: 'ofertas',
  esperar_ofertas: 'ofertas',
  llegada_manual: 'llegada',
  resolver_disputa: 'reclamo',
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
    case 'pasar_a_rapido':
      return 'Nadie ofertó a tiempo. Pásala a «Fixer elige» para cotizar y asignar.'
    case 'esperar_ofertas':
      return 'El cliente está recibiendo ofertas del personal. Cuando elija una, sigue el pago.'
    case 'verificar_comprobante':
      return 'Revisa el comprobante de pago: verifícalo o recházalo con motivo.'
    case 'asignar':
      if (modoDe(s) === 'ofertas')
        return 'El cliente ya eligió a la persona. Se asigna sola al verificar pago y casa.'
      return s.ofrecimiento
        ? 'Esperando que la persona acepte el servicio. Si no responde, pasa a la siguiente.'
        : 'Ofrécele el servicio a la mejor persona disponible o asígnalo directo.'
    case 'verificar_hogar':
      return 'Verifica la casa del cliente (llamada, foto por WhatsApp o servicio anterior). Sin eso no se asigna.'
    case 'llegada_manual':
      return 'Se bloqueó el código de llegada. Llama al cliente y, si confirma, registra la llegada a mano.'
    case 'resolver_disputa':
      return 'Revisa la verificación y decide el reclamo.'
    case 'registrar_llamada':
      return s.llamadaCierre?.resultado === 'no_contesta'
        ? 'El cliente no contestó. Vuelve a llamar y registra el resultado.'
        : 'Llama al cliente y registra cómo le fue.'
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
