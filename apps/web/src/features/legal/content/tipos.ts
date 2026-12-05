export interface DocumentoLegal {
  titulo: string
  fechaActualizacion: string
  introduccion?: string
  secciones: SeccionLegal[]
}

export interface SeccionLegal {
  /** Ancla en la URL, p. ej. "quienes-somos" */
  id: string
  titulo: string
  bloques: BloqueLegal[]
}

export type BloqueLegal =
  | { tipo: 'p'; texto: string }
  | { tipo: 'ul'; items: string[] }