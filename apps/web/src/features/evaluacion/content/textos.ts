import type { MetodoPago } from '@fixer/domain'

export type Estrellas = 1 | 2 | 3 | 4 | 5

export const VALORES_ESTRELLAS: readonly Estrellas[] = [1, 2, 3, 4, 5]

export const ETIQUETA_ESTRELLAS: Record<Estrellas, string> = {
  1: 'Muy mal',
  2: 'Mal',
  3: 'Regular',
  4: 'Bien',
  5: 'Excelente',
}

export const EVALUACION = {
  titulo: '¿Cómo te fue?',
  texto: 'Tu opinión nos ayuda a cuidar la calidad. Solo se puede enviar una vez.',
  leyenda: 'Califica el servicio',
  etiquetas: 'Lo que más te gustó',
  comentario: 'Comentario',
  placeholder: 'Qué te gustó o qué podemos mejorar',
  falta: 'Elige de 1 a 5 estrellas',
  enviar: 'Enviar evaluación',
  gracias: '¡Gracias por tu evaluación!',
  baja: 'Lamentamos que no saliera bien. Nuestro equipo te llamará para resolverlo.',
} as const

export const PROPINA = {
  leyenda: (quien: string) => `Propina para ${quien}`,
  tuPersonal: 'tu personal',
  sin: 'Sin propina',
  otro: 'Otro monto',
  monto: 'Monto en quetzales',
  rango: (min: string, max: string) => `De ${min} a ${max}.`,
  escribeMonto: 'Escribe el monto de la propina.',
  como: '¿Cómo la das?',
  metodo: { transferencia: 'Transferencia', tarjeta: 'Tarjeta', efectivo: 'Efectivo' } satisfies Record<MetodoPago, string>,
  ayudaMetodo: {
    transferencia: (quien: string) => `A la misma cuenta del pago. Se la pagamos a ${quien}.`,
    tarjeta: (quien: string) => `Te la cobramos y se la pagamos a ${quien}.`,
    efectivo: (quien: string) => `Dásela a ${quien} en persona.`,
  } satisfies Record<MetodoPago, (quien: string) => string>,
  todaPara: (quien: string) => `Toda la propina es para ${quien}.`,
  titulo: 'Deja una propina',
  dejar: 'Dejar propina',
  enviando: 'Enviando…',
  registrada: (monto: string, quien: string) => `Propina de ${monto} para ${quien}. ¡Gracias!`,
} as const
