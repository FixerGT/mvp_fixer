/**
 * Clave de la sesión en localStorage. Vive en un módulo sin `'use client'` porque también la lee
 * el script en línea de la portada, que se arma en el servidor.
 */
export const CLAVE_SESION = 'fixer-sesion'
