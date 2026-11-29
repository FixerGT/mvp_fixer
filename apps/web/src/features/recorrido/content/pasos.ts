export interface PasoRecorrido {
  elemento: string
  titulo: string
  descripcion: string
  /** Si el ancla está en otra ruta del panel, navega antes de resaltar. */
  ruta?: string
}

export const PASOS_RECORRIDO: PasoRecorrido[] = [
  {
    elemento: '[data-tour="navegacion"]',
    titulo: 'Navegación',
    descripcion: 'Aquí cambias de sección: resumen, bandeja, proveedoras y más.',
  },
  {
    elemento: '[data-tour="resumen"]',
    titulo: 'Resumen',
    descripcion: 'Vistazo del día: cuántas solicitudes hay y qué sigue.',
    ruta: '/panel/resumen',
  },
  {
    elemento: '[data-tour="bandeja"]',
    titulo: 'Bandeja y filtros',
    descripcion: 'Lista por antigüedad, con búsqueda y filtros de estado o fecha.',
    ruta: '/panel',
  },
  {
    elemento: '[data-tour="solicitud"]',
    titulo: 'Una solicitud',
    descripcion: 'Cotiza, confirma pago, asigna y cierra desde el detalle.',
    ruta: '/panel',
  },
  {
    elemento: '[data-tour="postulaciones"]',
    titulo: 'Postulaciones',
    descripcion: 'Revisa quién quiere trabajar contigo y muévelas por etapa.',
    ruta: '/panel/postulaciones',
  },
  {
    elemento: '[data-tour="proveedores"]',
    titulo: 'Proveedores',
    descripcion: 'Tu equipo activo y los municipios que cubre cada una.',
    ruta: '/panel/proveedores',
  },
  {
    elemento: '[data-tour="agenda"]',
    titulo: 'Agenda',
    descripcion: 'Quién tiene servicio hoy y en los próximos días.',
    ruta: '/panel/equipo',
  },
  {
    elemento: '[data-tour="buscador"]',
    titulo: 'Buscador',
    descripcion: 'Ctrl o ⌘ K abre la búsqueda rápida en solicitudes, personas y ayuda.',
  },
  {
    elemento: '[data-tour="ayuda"]',
    titulo: 'Ayuda',
    descripcion: 'Preguntas frecuentes y volver a ver este recorrido cuando quieras.',
  },
]

/** Pasos que aplican solo en una ruta concreta (tour por página). */
export const PASOS_POR_RUTA: Partial<Record<string, PasoRecorrido[]>> = {
  '/panel/resumen': PASOS_RECORRIDO.filter((p) => p.elemento.includes('resumen')),
  '/panel': PASOS_RECORRIDO.filter((p) => p.elemento.includes('bandeja') || p.elemento.includes('solicitud')),
  '/panel/proveedores': PASOS_RECORRIDO.filter((p) => p.elemento.includes('proveedores')),
  '/panel/equipo': PASOS_RECORRIDO.filter((p) => p.elemento.includes('agenda')),
  '/panel/postulaciones': PASOS_RECORRIDO.filter((p) => p.elemento.includes('postulaciones')),
}