/** Quién participa en el chat de un servicio. El personal es la persona asignada. */
export type RolChat = 'cliente' | 'personal' | 'equipo'

/** Nombre con el que aparece el equipo en el chat (no el de la persona del equipo). */
export const NOMBRE_EQUIPO_CHAT = 'Equipo Fixer'

export interface AutorMensaje {
  rol: RolChat
  /** Id de la cuenta (cliente, proveedor o usuario del equipo), para auditoría. */
  id: string
  /** Lo que se muestra: nombre de pila, o «Equipo Fixer». */
  nombre: string
}

export interface LecturaMensaje {
  rol: RolChat
  id: string
  en: string
}

export interface Mensaje {
  id: string
  solicitudId: string
  /**
   * Persona asignada cuando se escribió. Si se reasigna, la anterior deja de ver la
   * conversación y la nueva ve solo la suya (más lo que escriba el cliente desde entonces).
   */
  proveedorId: string
  autor: AutorMensaje
  /** Texto ya revisado: teléfonos, correos y enlaces van como «•••». */
  texto: string
  /** Se ocultó algún dato de contacto al guardarlo. */
  ocultado: boolean
  enviadoEn: string
  /** Quién lo leyó y cuándo. El autor lo lee al enviarlo. */
  leidoPor: LecturaMensaje[]
}

/**
 * - `sin_asignar`: todavía no hay persona asignada; no se puede escribir.
 * - `abierto`: desde la asignación hasta `horasTrasServicio` después de terminar.
 * - `cerrado`: solo lectura (pasó el plazo o se canceló).
 */
export type EstadoChat = 'sin_asignar' | 'abierto' | 'cerrado'

export interface SituacionChat {
  estado: EstadoChat
  /** Cuándo se abrió por primera vez (asignación). null si nunca se abrió. */
  abiertoEn: string | null
  /** Cuándo se cierra (o se cerró). null si todavía no se sabe. */
  cierraEn: string | null
}

export type CodigoErrorChat =
  | 'SIN_PERMISO'
  | 'CHAT_SIN_ASIGNAR'
  | 'CHAT_CERRADO'
  | 'MENSAJE_VACIO'
  | 'MENSAJE_LARGO'
  | 'DEMASIADOS_MENSAJES'

export interface ErrorChat {
  codigo: CodigoErrorChat
  mensaje: string
}

/** Lo que guarda el repositorio para saber si ya registró que el chat se abrió o cerró. */
export interface RegistroChat {
  estado: EstadoChat
  proveedorId: string | null
}
