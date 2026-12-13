import { FIXO_CONFIG } from '../config/fixo.config'

/**
 * Inventario de datos personales del cliente: qué guardamos, para qué, quién lo ve y por cuánto
 * tiempo. Se muestra en "Mis datos" (`/mi-hogar/datos`) y sirve de base para el aviso de privacidad.
 *
 * "Quién lo ve" debe coincidir con las reglas que el código aplica:
 *  - casa: `vistaHogar()` en `hogar/privacidad.ts`;
 *  - fotos del servicio: `FIXO_CONFIG.retencionFotosDias`.
 * Los plazos marcados como `pendiente` los confirma FIXO con su asesor legal.
 */
export interface DatoPersonal {
  id: string
  dato: string
  paraQue: string
  quienLoVe: string
  cuantoTiempo: string
  obligatorio: boolean
  pendiente?: boolean
}

export const INVENTARIO_DATOS: readonly DatoPersonal[] = [
  {
    id: 'nombre-telefono',
    dato: 'Tu nombre y tu teléfono',
    paraQue: 'Entrar a tu cuenta con un código y avisarte de tu servicio.',
    quienLoVe: 'Tú y nuestro equipo.',
    cuantoTiempo: 'Mientras tengas tu cuenta.',
    obligatorio: true,
    pendiente: true,
  },
  {
    id: 'detalles-casa',
    dato: 'Casa o apartamento, cuartos, baños, niveles y mascotas',
    paraQue: 'Calcular el tiempo y el precio, y mandar a la persona indicada.',
    quienLoVe: 'Tú y nuestro equipo. La persona de servicio, desde que le ofrecemos el trabajo.',
    cuantoTiempo: 'Mientras la casa esté en tu cuenta.',
    obligatorio: true,
  },
  {
    id: 'municipio-zona',
    dato: 'Municipio y zona',
    paraQue: 'Asignarte a alguien que trabaje cerca.',
    quienLoVe: 'Tú y nuestro equipo. La persona de servicio, desde que le ofrecemos el trabajo.',
    cuantoTiempo: 'Mientras la casa esté en tu cuenta.',
    obligatorio: true,
  },
  {
    id: 'direccion',
    dato: 'Dirección exacta, referencias y cómo entrar',
    paraQue: 'Llegar a tu casa.',
    quienLoVe:
      'Tú y nuestro equipo; cada vez que alguien del equipo la abre, queda registrado. La persona asignada, solo desde el día anterior al servicio, y se le oculta 2 horas después de terminar.',
    cuantoTiempo: 'Mientras la casa esté en tu cuenta.',
    obligatorio: true,
  },
  {
    id: 'quien-abre',
    dato: 'Quién abre la puerta (nombre y teléfono)',
    paraQue: 'Coordinar la llegada cuando no estás.',
    quienLoVe: 'Igual que la dirección exacta.',
    cuantoTiempo: 'Hasta que lo quites de tu casa.',
    obligatorio: false,
  },
  {
    id: 'ubicacion',
    dato: 'Ubicación de tu casa en el mapa',
    paraQue: 'Que la persona asignada llegue sin vueltas y comprobar que llegó.',
    quienLoVe: 'Tú y nuestro equipo. La persona asignada, igual que la dirección exacta: desde el día anterior al servicio.',
    cuantoTiempo: 'Mientras la casa esté en tu cuenta.',
    obligatorio: false,
  },
  {
    id: 'llegada',
    dato: 'Hora de llegada, distancia a tu casa, foto de la fachada y si se confirmó con tu código',
    paraQue: 'Probar que llegó la persona asignada.',
    quienLoVe: 'Tú y nuestro equipo.',
    cuantoTiempo: 'Mientras exista el registro del servicio.',
    obligatorio: true,
    pendiente: true,
  },
  {
    id: 'fotos-servicio',
    dato: 'Fotos de antes y después del servicio',
    paraQue: 'Mostrar el trabajo hecho y resolver un reclamo.',
    quienLoVe: 'Tú y nuestro equipo.',
    cuantoTiempo: `${FIXO_CONFIG.retencionFotosDias} días. Si hay un reclamo, hasta que se resuelva.`,
    obligatorio: true,
  },
  {
    id: 'pago-factura',
    dato: 'Pago con tarjeta y datos de factura (NIT y nombre)',
    paraQue: 'Confirmar tu pago y emitir tu factura electrónica.',
    quienLoVe: 'Tú y nuestro equipo. Los datos de tu tarjeta no los guardamos.',
    cuantoTiempo: 'El plazo que pida la ley contable.',
    obligatorio: true,
    pendiente: true,
  },
  {
    id: 'mensajes',
    dato: 'Mensajes con la persona asignada',
    paraQue: 'Coordinar tu servicio sin compartir tu número y resolver un reclamo.',
    quienLoVe:
      'Tú, la persona asignada mientras tenga el servicio, y nuestro equipo. Los teléfonos, correos y enlaces se ocultan al enviarlos.',
    cuantoTiempo: `${FIXO_CONFIG.chat.retencionDias} días después de cerrar la conversación. Si hay un reclamo, hasta que se resuelva.`,
    obligatorio: false,
    pendiente: true,
  },
  {
    id: 'evaluacion',
    dato: 'Tu evaluación del servicio',
    paraQue: 'Cuidar la calidad y reconocer al buen personal.',
    quienLoVe: 'Tú y nuestro equipo.',
    cuantoTiempo: 'Mientras exista el registro del servicio.',
    obligatorio: false,
  },
]

/** Lo que no pedimos ni guardamos. */
export const DATOS_QUE_NO_PEDIMOS: readonly string[] = [
  'Contraseñas',
  'Metros cuadrados de tu casa',
  'Fotos del interior de tu casa',
  'Horarios en que tu casa está sola',
  'Qué cosas de valor tienes',
  'Datos de tu tarjeta',
]
