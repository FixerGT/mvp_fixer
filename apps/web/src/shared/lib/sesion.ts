'use client'

import { useSyncExternalStore } from 'react'

/**
 * Identidades guardadas en el navegador. Las comparten las pantallas del cliente,
 * del personal y el recorrido /demo (mismo sitio, mismo almacenamiento).
 *
 * - Cliente: token de sesión que devuelve `verificarCodigo`. En la fase 2 es una
 *   cookie httpOnly que pone la API; aquí vive en localStorage solo por ser demo.
 * - Personal: en la demo se elige quién eres; en la fase 2 entra con teléfono + código.
 */
export const CLAVE_SESION_CLIENTE = 'fixer-sesion-cliente'
export const CLAVE_PERSONAL_DEMO = 'fixer-personal-demo'
const EVENTO = 'fixer-sesion'

function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave)
  } catch {
    return null
  }
}

function escribir(clave: string, valor: string | null) {
  try {
    if (valor === null) localStorage.removeItem(clave)
    else localStorage.setItem(clave, valor)
  } catch {
    /* almacenamiento bloqueado: la sesión dura lo que la pestaña */
  }
  window.dispatchEvent(new Event(EVENTO))
}

function suscribir(cb: () => void) {
  window.addEventListener('storage', cb)
  window.addEventListener(EVENTO, cb)
  return () => {
    window.removeEventListener('storage', cb)
    window.removeEventListener(EVENTO, cb)
  }
}

export const sesionCliente = {
  leer: () => leer(CLAVE_SESION_CLIENTE),
  guardar: (token: string) => escribir(CLAVE_SESION_CLIENTE, token),
  borrar: () => escribir(CLAVE_SESION_CLIENTE, null),
}

export const personalDemo = {
  leer: () => leer(CLAVE_PERSONAL_DEMO),
  guardar: (proveedorId: string) => escribir(CLAVE_PERSONAL_DEMO, proveedorId),
  borrar: () => escribir(CLAVE_PERSONAL_DEMO, null),
}

/** Token de sesión del cliente; null si no hay. `undefined` antes de hidratar. */
export function useSesionCliente(): string | null | undefined {
  return useSyncExternalStore(suscribir, sesionCliente.leer, () => undefined)
}

/** Id de la persona del personal elegida en la demo; null si no hay. `undefined` antes de hidratar. */
export function usePersonalDemo(): string | null | undefined {
  return useSyncExternalStore(suscribir, personalDemo.leer, () => undefined)
}
