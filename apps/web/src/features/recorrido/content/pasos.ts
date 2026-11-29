export interface PasoRecorrido {
  elemento: string
  titulo: string
  descripcion: string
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
  },
  {
    elemento: '[data-tour="bandeja"]',
    titulo: 'Bandeja y filtros',
    descripcion: 'Lista por antigüedad, con búsqueda y filtros de estado o fecha.',
  },
  {
    elemento: '[data-tour="solicitud"]',
    titulo: 'Una solicitud',
    descripcion: 'Cotiza, confirma pago, asigna y cierra desde el detalle.',
  },
  {
    elemento: '[data-tour="postulaciones"]',
    titulo: 'Postulaciones',
    descripcion: 'Revisa quién quiere trabajar contigo y muévelas por etapa.',
  },
  {
    elemento: '[data-tour="proveedores"]',
    titulo: 'Proveedores',
    descripcion: 'Tu equipo activo y los municipios que cubre cada una.',
  },
  {
    elemento: '[data-tour="agenda"]',
    titulo: 'Agenda',
    descripcion: 'Quién tiene servicio hoy y en los próximos días.',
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