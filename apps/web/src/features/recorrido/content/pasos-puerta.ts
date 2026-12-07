import type { PuertaRecorrido } from '../model/recorrido'
import type { PasoRecorrido } from '../model/tipos'

/**
 * Guía corta de cada puerta. No cambia de pantalla sola: explica lo que ya está a la vista.
 * El recorrido largo del panel sigue en Ayuda.
 */
const BIENVENIDA =
  'Te mostramos dónde está cada cosa. Puedes saltarla y volver a verla con el signo ?.'

export const PASOS_PUERTA: Record<PuertaRecorrido, readonly PasoRecorrido[]> = {
  cliente: [
    {
      id: 'bienvenida-cliente',
      familia: 'bienvenida',
      titulo: 'Te damos la bienvenida',
      descripcion: BIENVENIDA,
      sinAncla: true,
      ruta: '/mi-hogar',
    },
    {
      id: 'pedir',
      familia: 'hogar',
      titulo: 'Pedir una limpieza',
      descripcion: 'Elige la casa, el servicio, el día y el turno. Con eso armas la solicitud.',
      ancla: '[data-tour="mi-hogar-nueva"]',
      ruta: '/mi-hogar',
    },
    {
      id: 'casas',
      familia: 'hogar',
      titulo: 'Tus casas',
      descripcion: 'La dirección y el pin se guardan una sola vez. Después solo eliges cuál.',
      ancla: '[data-tour="mi-hogar-propiedades"]',
      ruta: '/mi-hogar',
    },
    {
      id: 'servicios',
      familia: 'hogar',
      titulo: 'Tus servicios',
      descripcion: 'Aquí ves en qué va cada limpieza y abres la que quieras seguir.',
      ancla: '[data-tour="mi-hogar-solicitudes"]',
      ruta: '/mi-hogar',
    },
    {
      id: 'cuenta',
      familia: 'barra',
      titulo: 'Tu cuenta',
      descripcion: 'El menú con tu nombre cambia tus datos y, al final, cierra sesión.',
      ancla: '[data-tour="menu-cliente"]',
      ruta: '/mi-hogar',
    },
    {
      id: 'ayuda',
      familia: 'barra',
      titulo: 'El signo ?',
      descripcion: 'Siempre está aquí si no sabes qué dato poner o para qué sirve algo.',
      ancla: '[data-tour="boton-recorrido"]',
      ruta: '/mi-hogar',
    },
  ],
  proveedor: [
    {
      id: 'bienvenida-personal',
      familia: 'bienvenida',
      titulo: 'Te damos la bienvenida',
      descripcion: BIENVENIDA,
      sinAncla: true,
      ruta: '/proveedor',
    },
    {
      id: 'hoy',
      familia: 'seccion',
      titulo: 'Hoy y los próximos',
      descripcion: 'Los servicios que te asignamos. Si no hay, el día queda libre.',
      ancla: '[data-tour="inicio-personal"]',
      ruta: '/proveedor',
    },
    {
      id: 'secciones',
      familia: 'nav',
      titulo: 'Agenda, trabajos y más',
      descripcion: 'Mis servicios, la agenda y los trabajos cerca de tus municipios.',
      ancla: '[data-tour="nav-personal"]',
      anclaMovil: '[data-tour="nav-personal-movil"]',
      ruta: '/proveedor',
    },
    {
      id: 'accesos',
      familia: 'seccion',
      titulo: 'Tu semana',
      descripcion: 'Disponibilidad, ganancias y calificaciones. Los días y turnos se eligen ahí.',
      ancla: '[data-tour="accesos-personal"]',
      ruta: '/proveedor',
    },
    {
      id: 'cuenta',
      familia: 'barra',
      titulo: 'Tu cuenta',
      descripcion: 'El menú con tu nombre cambia tus datos, tu teléfono y tus municipios, y cierra sesión.',
      ancla: '[data-tour="menu-personal"]',
      ruta: '/proveedor',
    },
    {
      id: 'ayuda',
      familia: 'barra',
      titulo: 'El signo ?',
      descripcion: 'Ábrelo si dudas qué completar o para qué es una parte de la pantalla.',
      ancla: '[data-tour="boton-recorrido"]',
      ruta: '/proveedor',
    },
  ],
  equipo: [
    {
      id: 'bienvenida',
      familia: 'bienvenida',
      titulo: 'Te damos la bienvenida',
      descripcion: BIENVENIDA,
      sinAncla: true,
      ruta: '/panel',
    },
    {
      id: 'solicitudes',
      familia: 'nav',
      titulo: 'Solicitudes',
      descripcion: 'Lo que pidieron los clientes. Cada una lleva un código FX-.',
      ancla: '[data-tour="grupo-clientes"]',
      anclaMovil: '[data-tour="nav-solicitudes-movil"]',
      ruta: '/panel',
    },
    {
      id: 'postulaciones',
      familia: 'nav',
      titulo: 'Postulaciones',
      descripcion: 'Quien quiere unirse. La referencia es PO- y avanza por etapas, sin saltarlas.',
      ancla: '[data-tour="grupo-proveedores"]',
      anclaMovil: '[data-tour="nav-postulaciones-movil"]',
      ruta: '/panel',
    },
    {
      id: 'lista',
      familia: 'solicitud',
      titulo: 'La bandeja',
      descripcion: 'Abre una fila para cotizar, confirmar y seguir el servicio.',
      ancla: '[data-tour="lista-solicitudes"]',
      ruta: '/panel',
    },
    {
      id: 'cuenta',
      familia: 'barra',
      titulo: 'Tu cuenta',
      descripcion: 'Ves con qué cuenta entraste, editas tu nombre y cierras sesión.',
      ancla: '[data-tour="menu-usuario"]',
      ruta: '/panel',
    },
    {
      id: 'ayuda',
      familia: 'barra',
      titulo: 'El signo ?',
      descripcion: 'Repite esta guía. La guía larga, sección por sección, está en Ayuda.',
      ancla: '[data-tour="boton-recorrido"]',
      ruta: '/panel',
    },
  ],
}
