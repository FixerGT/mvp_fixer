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
  { id: 'proveedores', titulo: 'Personal', href: '/panel/proveedores', palabrasClave: 'equipo personas proveedores' },
  { id: 'postulaciones', titulo: 'Postulaciones', href: '/panel/postulaciones', palabrasClave: 'candidatas CV' },
  { id: 'agenda', titulo: 'Agenda', href: '/panel/equipo', palabrasClave: 'calendario hoy servicios' },
  {
    id: 'calendario',
    titulo: 'Calendario de despacho',
    href: '/panel/calendario',
    palabrasClave: 'asignar turnos semana día personal',
  },
  { id: 'clientes', titulo: 'Clientes', href: '/panel/clientes', palabrasClave: 'ficha historial directorio' },
  {
    id: 'reportes',
    titulo: 'Reportes',
    href: '/panel/reportes',
    palabrasClave: 'ingresos servicios cancelaciones reclamos números',
  },
  { id: 'bitacora', titulo: 'Bitácora', href: '/panel/bitacora', palabrasClave: 'historial cambios' },
  { id: 'ayuda', titulo: 'Ayuda', href: '/panel/ayuda', palabrasClave: 'preguntas recorrido' },
  { id: 'ajustes', titulo: 'Ajustes', href: '/panel/ajustes', palabrasClave: 'admin servicios usuarios' },
  { id: 'cuenta', titulo: 'Mis datos', href: '/panel/cuenta', palabrasClave: 'nombre cuenta sesión' },
]