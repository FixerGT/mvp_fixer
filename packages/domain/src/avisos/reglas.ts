import { nombreEnChat } from '../chat/reglas'
import type { TipoAccion } from '../solicitud/esquemas'
import type { Solicitud } from '../solicitud/tipos'
import { formatoFechaServicio } from '../util/tiempo'

/**
 * Avisos que Fixer le manda a cada quien (por WhatsApp cuando esté contratado; hoy se guardan en
 * una bandeja de salida que el equipo ve en el panel). Aquí se decide qué aviso sale después de
 * cada paso y qué dice. Nunca llevan dirección, ubicación, código de llegada ni montos: solo el
 * código del servicio (FX-0001), el nombre de pila de la persona asignada y a dónde entrar.
 */

export const TIPOS_AVISO_WHATSAPP = [
  'codigo_acceso',
  'cotizacion_lista',
  'persona_asignada',
  'servicio_nuevo',
  'en_camino',
  'todo_bien',
  'enlace_pago',
  'pago_recibido',
  'recordatorio_servicio',
  'retraso_personal',
  'garantia_respuesta',
  'credito_disponible',
  'liquidacion_lista',
  'zona_disponible',
] as const
export type TipoAvisoWhatsApp = (typeof TIPOS_AVISO_WHATSAPP)[number]

export const ETIQUETA_AVISO: Record<TipoAvisoWhatsApp, string> = {
  codigo_acceso: 'Código de acceso',
  cotizacion_lista: 'Cotización lista',
  persona_asignada: 'Persona asignada',
  servicio_nuevo: 'Servicio nuevo para el personal',
  en_camino: 'Va en camino',
  todo_bien: '¿Todo bien?',
  enlace_pago: 'Enlace de pago',
  pago_recibido: 'Pago recibido',
  recordatorio_servicio: 'Recordatorio del servicio',
  retraso_personal: 'Retraso de la persona asignada',
  garantia_respuesta: 'Respuesta de garantía',
  credito_disponible: 'Crédito disponible',
  liquidacion_lista: 'Liquidación lista',
  zona_disponible: 'Ya llegamos a tu zona',
}

/** A quién va: la cuenta del cliente o de la persona del personal, o un teléfono (código). */
export type DestinoAviso =
  | { tipo: 'cliente'; id: string }
  | { tipo: 'proveedor'; id: string }
  | { tipo: 'telefono'; telefono: string }

export interface AvisoNuevo {
  tipo: TipoAvisoWhatsApp
  destino: DestinoAviso
  solicitudId: string | null
  /** Texto listo para enviar, sin datos sensibles. */
  texto: string
  /** Ruta dentro de Fixer para abrir al tocar el aviso. */
  enlace: string | null
}

/** Lo que guarda la bandeja de salida y ve el equipo. El teléfono va oculto. */
export interface AvisoEnBandeja {
  id: string
  creadoEn: string
  tipo: TipoAvisoWhatsApp
  canal: 'whatsapp'
  /** `bandeja`: se guardó y no salió (WhatsApp simulado). `enviado`/`fallo`: con un envío real. */
  estado: 'bandeja' | 'pendiente' | 'enviado' | 'fallo'
  destino: { tipo: DestinoAviso['tipo']; id: string | null; telefono: string }
  solicitudId: string | null
  texto: string
  enlace: string | null
}

/** «55551234» → «••••••34». Solo los 2 últimos dígitos, como en los registros. */
export function telefonoOcultoAviso(telefono: string): string {
  return telefono ? `••••••${telefono.slice(-2)}` : ''
}

/**
 * El aviso del código de acceso. El código va oculto: la bandeja nunca lo guarda; un envío real
 * lo pone al mandar el mensaje.
 */
export function avisoCodigoAcceso(telefono: string, minutos = 10): AvisoNuevo {
  return {
    tipo: 'codigo_acceso',
    destino: { tipo: 'telefono', telefono },
    solicitudId: null,
    texto: `Tu código de Fixer es ••••••. Vence en ${minutos} minutos. No lo compartas con nadie.`,
    enlace: null,
  }
}

/**
 * Avisos que salen después de una acción que ya se guardó. `antes` y `despues` son la misma
 * solicitud; `nombrePersonal` es el nombre de quien quedó asignada (si aplica).
 */
export function avisosDeAccion(
  accion: TipoAccion,
  antes: Solicitud,
  despues: Solicitud,
  nombrePersonal: string | null,
): AvisoNuevo[] {
  const s = despues
  const cliente: DestinoAviso = { tipo: 'cliente', id: s.clienteId }
  const seguimiento = `/mi-hogar/servicios/${s.id}`
  const pila = nombrePersonal ? nombreEnChat(nombrePersonal) : 'La persona asignada'
  switch (accion) {
    case 'cotizar':
      return [
        {
          tipo: 'cotizacion_lista',
          destino: cliente,
          solicitudId: s.id,
          texto: `Tu cotización de ${s.codigo} está lista. Revísala y acéptala en Fixer.`,
          enlace: seguimiento,
        },
      ]
    case 'asignar': {
      if (!s.proveedorId || antes.proveedorId === s.proveedorId) return []
      const fecha = formatoFechaServicio(s.fecha)
      return [
        {
          tipo: 'persona_asignada',
          destino: cliente,
          solicitudId: s.id,
          texto: `${pila} va a atender tu servicio ${s.codigo} el ${fecha}. Su identidad la verificó Fixer.`,
          enlace: seguimiento,
        },
        {
          tipo: 'servicio_nuevo',
          destino: { tipo: 'proveedor', id: s.proveedorId },
          solicitudId: s.id,
          texto: `Tienes un servicio nuevo: ${s.codigo} el ${fecha}. Revisa los detalles en Fixer.`,
          enlace: `/proveedor/servicio/${s.id}`,
        },
      ]
    }
    case 'marcar_en_camino':
      return [
        {
          tipo: 'en_camino',
          destino: cliente,
          solicitudId: s.id,
          texto: `${pila} va en camino a tu casa (${s.codigo}). Puedes ver cuánto le falta en Fixer.`,
          enlace: seguimiento,
        },
      ]
    case 'registrar_salida':
      return [
        {
          tipo: 'todo_bien',
          destino: cliente,
          solicitudId: s.id,
          texto: `¿Todo bien con tu servicio ${s.codigo}? Confírmalo o cuéntanos qué pasó en las próximas 48 horas.`,
          enlace: seguimiento,
        },
      ]
    case 'registrar_enlace_pago':
      return [
        {
          tipo: 'enlace_pago',
          destino: cliente,
          solicitudId: s.id,
          texto: `Tu reserva ${s.codigo} está lista. Paga con tarjeta en Fixer y queda confirmada al pagar.`,
          enlace: seguimiento,
        },
      ]
    case 'registrar_pago':
    case 'aplicar_credito': {
      if (!s.pago || s.pago.estado !== 'pagado' || antes.pago?.estado === 'pagado') return []
      return [
        {
          tipo: 'pago_recibido',
          destino: cliente,
          solicitudId: s.id,
          texto: `Recibimos tu pago de ${s.codigo}. Tu reserva está confirmada.`,
          enlace: seguimiento,
        },
      ]
    }
    case 'avisar_retraso': {
      if (!s.retraso) return []
      return [
        {
          tipo: 'retraso_personal',
          destino: cliente,
          solicitudId: s.id,
          texto: `${pila} se va a retrasar unos ${s.retraso.minutos} minutos en tu servicio ${s.codigo}. Gracias por tu paciencia.`,
          enlace: seguimiento,
        },
      ]
    }
    case 'programar_repaso':
    case 'rechazar_repaso':
      return [
        {
          tipo: 'garantia_respuesta',
          destino: cliente,
          solicitudId: s.id,
          texto:
            accion === 'programar_repaso'
              ? `Programamos tu repaso sin costo de ${s.codigo}. Revisa la fecha en Fixer.`
              : `Revisamos tu solicitud de repaso de ${s.codigo}. Mira la respuesta en Fixer o escríbenos a atencion@fixer.gt.`,
          enlace: seguimiento,
        },
      ]
    default:
      return []
  }
}
