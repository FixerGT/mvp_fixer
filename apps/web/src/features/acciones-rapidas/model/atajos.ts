/**
 * Atajos de teclado del panel, solo en escritorio. Una letra sin Ctrl, Alt ni Cmd, y nunca mientras
 * se escribe en un campo o hay un diálogo abierto: así no estorban a quien usa lector de pantalla
 * o navega con Tab. La lista se muestra en «Atajos» (o con «?»).
 */
export interface Atajo {
  /** Como se muestra: "J", "↓", "?". */
  teclas: string[]
  descripcion: string
}

export const ATAJOS_BANDEJA: readonly Atajo[] = [
  { teclas: ['J', '↓'], descripcion: 'Siguiente solicitud de la lista' },
  { teclas: ['K', '↑'], descripcion: 'Solicitud anterior' },
  { teclas: ['X'], descripcion: 'Elegir o quitar la solicitud (para hacer varias a la vez)' },
  { teclas: ['/'], descripcion: 'Buscar' },
  { teclas: ['?'], descripcion: 'Ver estos atajos' },
]

export const ATAJOS_DETALLE: readonly Atajo[] = [
  { teclas: ['A'], descripcion: 'Asignar a la persona sugerida' },
  { teclas: ['P'], descripcion: 'Verificar el pago (si hay comprobante en revisión)' },
  { teclas: ['R'], descripcion: 'Reenviar el aviso al cliente' },
  { teclas: ['L'], descripcion: 'Llamar al cliente' },
  { teclas: ['F'], descripcion: 'Abrir la ficha del cliente' },
]

export interface TeclaPulsada {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  /** Etiqueta del elemento con el foco (`INPUT`, `TEXTAREA`…). */
  etiqueta: string | null
  editable: boolean
  /** Hay un diálogo modal abierto. */
  dialogoAbierto: boolean
}

const CAMPOS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

/** La tecla normalizada para el mapa de atajos, o null si no se debe tomar como atajo. */
export function teclaDeAtajo(t: TeclaPulsada): string | null {
  if (t.ctrlKey || t.metaKey || t.altKey || t.dialogoAbierto) return null
  if (t.editable || (t.etiqueta && CAMPOS.has(t.etiqueta))) return null
  if (t.key === 'ArrowDown' || t.key === 'ArrowUp') return t.key
  if (t.key.length !== 1) return null
  return t.key.toLowerCase()
}
