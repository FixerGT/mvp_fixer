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
    // En la bandeja sin selección se resalta la primera fila; en el detalle, la solicitud abierta.
    elemento: '[data-tour="solicitud"], [data-tour="bandeja"] li',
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

const CLAVES_PANEL = [
  '/panel/postulaciones',
  '/panel/proveedores',
  '/panel/equipo',
  '/panel/resumen',
  '/panel/ayuda',
] as const

/** Resuelve la clave de pasos según la ruta actual del panel. */
export function claveRutaPanel(pathname: string): keyof typeof PASOS_POR_RUTA {
  for (const clave of CLAVES_PANEL) {
    if (pathname === clave || pathname.startsWith(`${clave}/`)) return clave
  }
  return '/panel'
}

/** Primera visita: navegación lateral + pasos de la página actual, sin cambiar de ruta. */
export function pasosRecorridoInicial(pathname: string): PasoRecorrido[] {
  const nav = PASOS_RECORRIDO[0]!
  const porRuta = PASOS_POR_RUTA[claveRutaPanel(pathname)] ?? []
  const vistos = new Set<string>()
  const resultado: PasoRecorrido[] = []
  for (const paso of [nav, ...porRuta]) {
    if (vistos.has(paso.elemento)) continue
    vistos.add(paso.elemento)
    resultado.push({ elemento: paso.elemento, titulo: paso.titulo, descripcion: paso.descripcion })
  }
  return resultado
}