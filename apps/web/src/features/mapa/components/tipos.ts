import type { Coordenadas } from '@fixer/domain'

export interface PropsMapa {
  /** Nombre accesible del mapa ("Mapa con el pin de tu casa"). */
  etiqueta: string
  /** Pin de la casa. */
  casa?: Coordenadas | null
  /** Punto de la persona asignada mientras va en camino. */
  personal?: Coordenadas | null
  /** Dónde abrir el mapa si no hay pin. */
  centro: Coordenadas
  /** El pin se arrastra, se pone tocando el mapa o se mueve con las flechas. */
  editable?: boolean
  onCambiarCasa?: (c: Coordenadas) => void
  /** Centro de la vista cada vez que el mapa deja de moverse. */
  onVista?: (c: Coordenadas) => void
  /** Alto y márgenes: el mapa ocupa el alto que le den. */
  className?: string
}
