/** Textos de «pedir en 1 toque»: repetir, limpiezas fijas y favoritas. */

export const REPETIR = {
  boton: 'Repetir la última',
  titulo: 'Repetir tu última limpieza',
  texto: (servicio: string, casa: string) => `${servicio} en ${casa}. Confirma la fecha y el turno.`,
  fecha: 'Fecha',
  turno: 'Turno',
  pedir: 'Pedir otra vez',
  pidiendo: 'Pidiendo…',
  volver: 'Volver',
  conPersona: (nombre: string) => `Se lo ofrecemos primero a ${nombre}.`,
} as const

export const FIJAS = {
  titulo: 'Limpiezas fijas',
  proxima: (fecha: string) => `Próxima: ${fecha}`,
  pausada: 'En pausa',
  pausar: 'Pausar',
  reanudar: 'Reanudar',
  cancelar: 'Cancelar',
  confirmarCancelar: '¿Cancelar esta limpieza fija?',
  confirmarTexto: 'Las visitas que ya están agendadas siguen igual.',
  siCancelar: 'Sí, cancelar',
  noCancelar: 'Volver',
} as const

export const FAVORITAS = {
  titulo: 'Tus favoritas',
  ayuda: 'Se las ofrecemos primero cuando pides con «Fixer elige».',
  quitar: (nombre: string) => `Quitar a ${nombre}`,
} as const
