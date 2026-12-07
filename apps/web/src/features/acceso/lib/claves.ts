/**
 * Clave de la sesión en localStorage. Vive en un módulo sin `'use client'` porque también la lee
 * el script en línea de la portada, que se arma en el servidor.
 */
export const CLAVE_SESION = 'fixer-sesion'

/**
 * Estado de la demo en el navegador. No se borra al cerrar sesión ni al cambiar de cuenta:
 * si se borra, la postulación o la solicitud nunca llega al panel.
 */
export const CLAVE_DATOS_DEMO = 'fixer-demo-v4'
