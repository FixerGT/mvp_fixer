import type { PaginaPanel } from '../model/buscar'

export const PAGINAS_PANEL: PaginaPanel[] = [
  { id: 'resumen', titulo: 'Resumen', href: '/panel/resumen', palabrasClave: 'inicio métricas día' },
  { id: 'bandeja', titulo: 'Bandeja', href: '/panel', palabrasClave: 'solicitudes correo estados' },
  {
    id: 'nueva-solicitud',
    titulo: 'Nueva solicitud',
    href: '/panel/solicitudes/nueva',
    palabrasClave: 'llamada teléfono cliente pedir crear',
  },
  { id: 'proveedores', titulo: 'Proveedores', href: '/panel/proveedores', palabrasClave: 'equipo personas' },
  { id: 'postulaciones', titulo: 'Postulaciones', href: '/panel/postulaciones', palabrasClave: 'candidatas CV' },
  { id: 'agenda', titulo: 'Agenda', href: '/panel/equipo', palabrasClave: 'calendario hoy servicios' },
  { id: 'bitacora', titulo: 'Bitácora', href: '/panel/bitacora', palabrasClave: 'historial cambios' },
  { id: 'ayuda', titulo: 'Ayuda', href: '/panel/ayuda', palabrasClave: 'preguntas recorrido' },
  { id: 'ajustes', titulo: 'Ajustes', href: '/panel/ajustes', palabrasClave: 'admin servicios usuarios' },
]