/** Textos de cambiar la fecha y cancelar desde el servicio. Tú, frases cortas. */

export const CAMBIOS = {
  titulo: '¿Necesitas un cambio?',
  cambiarFecha: 'Cambiar fecha',
  cancelar: 'Cancelar solicitud',
} as const

export const REPROGRAMAR = {
  titulo: 'Cambiar la fecha',
  fecha: 'Nuevo día',
  turno: 'Turno',
  motivo: 'Motivo',
  opcional: '(opcional)',
  confirmar: 'Cambiar fecha',
  enviando: 'Cambiando…',
  volver: 'No, volver',
  listo: 'Listo, cambiamos la fecha.',
  /** Qué pasa con la persona asignada. */
  conPersona: (nombre: string) =>
    `Si ${nombre} está libre ese día, sigue contigo. Si no, te asignamos a otra persona y te avisamos.`,
  sinPersona: 'Te asignamos a alguien para el nuevo día y te avisamos.',
  restantes: (n: number) => (n === 1 ? 'Te queda 1 cambio.' : `Te quedan ${n} cambios.`),
} as const

export const CANCELAR = {
  titulo: '¿Cancelar tu solicitud?',
  texto: 'Cuéntanos por qué. Así mejoramos.',
  motivo: 'Motivo',
  confirmar: 'Sí, cancelar',
  confirmarConCargo: 'Cancelar con cargo',
  enviando: 'Cancelando…',
  volver: 'No, volver',
} as const
