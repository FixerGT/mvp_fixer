/**
 * Inventario de datos personales: qué guardamos, para qué, quién lo ve, dónde y por cuánto tiempo.
 * Se muestra al cliente en "Mis datos" y sirve de base para el aviso de privacidad.
 * Los plazos marcados como `pendiente` los confirma FIXO.
 */
export interface DatoPersonal {
  id: string
  dato: string
  paraQue: string
  quienLoVe: string
  dondeSeGuarda: string
  cuantoTiempo: string
  obligatorio: boolean
  pendiente?: boolean
}

export const INVENTARIO_DATOS: DatoPersonal[] = [
  {
    id: 'nombre-telefono',
    dato: 'Nombre y teléfono de WhatsApp',
    paraQue: 'Entrar a tu cuenta con un código y avisarte de tu servicio.',
    quienLoVe: 'Tú y el equipo de Fixer. El personal solo ve tu nombre de pila.',
    dondeSeGuarda: 'Base de datos cifrada de Fixer.',
    cuantoTiempo: 'Mientras tengas cuenta.',
    obligatorio: true,
  },
  {
    id: 'direcciones',
    dato: 'Tus direcciones y referencias',
    paraQue: 'Saber a dónde ir y no pedírtelas cada vez.',
    quienLoVe: 'Tú, el equipo de Fixer y el personal asignado, solo el día de su servicio.',
    dondeSeGuarda: 'Base de datos cifrada de Fixer.',
    cuantoTiempo: 'Hasta que las quites de tu cuenta.',
    obligatorio: true,
  },
  {
    id: 'detalles-casa',
    dato: 'Detalles de la casa (habitaciones, baños, niveles, mascotas)',
    paraQue: 'Calcular el tiempo del servicio y mandar a la persona indicada.',
    quienLoVe: 'Tú, el equipo de Fixer y el personal asignado.',
    dondeSeGuarda: 'Base de datos cifrada de Fixer.',
    cuantoTiempo: 'Mientras la dirección esté en tu cuenta.',
    obligatorio: true,
  },
  {
    id: 'tamano',
    dato: 'Tamaño aproximado de la casa (por rangos)',
    paraQue: 'Estimar el tiempo y el precio. Es opcional y no pedimos metros exactos.',
    quienLoVe: 'Tú y el equipo de Fixer.',
    dondeSeGuarda: 'Base de datos cifrada de Fixer.',
    cuantoTiempo: 'Mientras la dirección esté en tu cuenta.',
    obligatorio: false,
    pendiente: true,
  },
  {
    id: 'comprobante',
    dato: 'Comprobante de transferencia',
    paraQue: 'Confirmar tu pago.',
    quienLoVe: 'Solo el equipo autorizado de Fixer.',
    dondeSeGuarda: 'Almacenamiento privado, con enlaces que vencen.',
    cuantoTiempo: 'El plazo que exija la ley contable.',
    obligatorio: true,
    pendiente: true,
  },
  {
    id: 'dpi',
    dato: 'DPI del titular de la cuenta (si se pide)',
    paraQue: 'Validar que el pago es de quien dice ser.',
    quienLoVe: 'Solo el equipo autorizado de Fixer.',
    dondeSeGuarda: 'Almacenamiento privado, con enlaces que vencen.',
    cuantoTiempo: '30 días. Después se borra automáticamente.',
    obligatorio: false,
  },
  {
    id: 'llegada',
    dato: 'Hora de llegada y cómo se confirmó (QR o PIN)',
    paraQue: 'Probar que llegó la persona asignada y que estabas en casa.',
    quienLoVe: 'Tú y el equipo de Fixer.',
    dondeSeGuarda: 'Base de datos cifrada de Fixer.',
    cuantoTiempo: 'Mientras exista el registro del servicio.',
    obligatorio: true,
  },
  {
    id: 'evaluacion',
    dato: 'Tu evaluación del servicio',
    paraQue: 'Cuidar la calidad y reconocer al buen personal.',
    quienLoVe: 'El equipo de Fixer. El personal ve su promedio, no quién calificó.',
    dondeSeGuarda: 'Base de datos cifrada de Fixer.',
    cuantoTiempo: 'Mientras exista el registro del servicio.',
    obligatorio: false,
  },
]

/** Lo que NO pedimos ni guardamos. */
export const DATOS_QUE_NO_PEDIMOS = [
  'Contraseñas',
  'Datos de tarjeta',
  'Ubicación en tiempo real',
  'Fotos del interior de tu casa',
] as const
