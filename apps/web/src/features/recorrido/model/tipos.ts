/** Familia de contenido: solicitud y postulación van en pasos distintos. */
export type FamiliaPaso = 'nav' | 'barra' | 'solicitud' | 'postulacion' | 'seccion' | 'hogar' | 'bienvenida'

export type AcentoRecorrido = 'anil' | 'sol'

export interface PasoRecorrido {
  id: string
  titulo: string
  descripcion: string
  familia: FamiliaPaso
  /** Ruta del panel antes de mostrar el paso (omitir en bienvenida). */
  ruta?: string
  /** Selector escritorio (≥768px). */
  ancla?: string
  /** Selector móvil; si falta y hay `ancla`, se usa la misma cuando sigue visible. */
  anclaMovil?: string
  /** Sin resaltar elemento (p. ej. bienvenida). */
  sinAncla?: boolean
  /** No mostrar en viewports <768px si no hay ancla móvil equivalente. */
  omitirEnMovil?: boolean
  acento?: AcentoRecorrido
  /** Al ir a esta ruta, activa sesión demo de cliente (Mi hogar). */
  requiereSesionCliente?: boolean
  /** Antes del paso, abre el primer registro de la lista (clic en este selector)… */
  abrirPrimero?: string
  /** …salvo que ya haya uno abierto (este selector existe). */
  abiertoSi?: string
}