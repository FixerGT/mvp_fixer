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
  comentario: 'Comentario',
  placeholder: 'Qué te gustó o qué podemos mejorar',
  falta: 'Elige de 1 a 5 estrellas',
  enviar: 'Enviar evaluación',
  gracias: '¡Gracias por tu evaluación!',
} as const
