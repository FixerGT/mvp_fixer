'use client'

import { useCallback, useSyncExternalStore } from 'react'

export type TipoSesion = 'cliente' | 'equipo' | 'proveedor'

export interface SesionFixer {
  tipo: TipoSesion
  id: string
}

const CLAVE = 'fixer-sesion'
const EVENTO = 'fixer-sesion-cambio'

/** Claves de navegador que no se borran al cerrar sesión ni al cambiar de cuenta. */
export const CLAVES_DEL_NAVEGADOR = ['fixer-demo-v3', 'fixer-panel-sidebar', 'fx-intro'] as const

let respaldo: SesionFixer | null = null
let cacheCrudo: string | null | undefined
let cacheSesion: SesionFixer | null = null

function parsear(crudo: string | null): SesionFixer | null {
  if (!crudo) return null
  try {
    const o = JSON.parse(crudo) as SesionFixer
    if (o.tipo !== 'cliente' && o.tipo !== 'equipo' && o.tipo !== 'proveedor') return null
    if (typeof o.id !== 'string' || !o.id) return null
    return o
  } catch {
    return null
  }
}

function leer(): SesionFixer | null {
  if (typeof window === 'undefined') return respaldo
  try {
    const crudo = window.localStorage.getItem(CLAVE)
    if (crudo === cacheCrudo) return cacheSesion ?? respaldo
    cacheCrudo = crudo
    cacheSesion = parsear(crudo)
    return cacheSesion ?? respaldo
  } catch {
    return respaldo
  }
}

function suscribir(cb: () => void) {
  const h = (e: Event) => {
    if (e.type === EVENTO || (e as StorageEvent).key === CLAVE) {
      cacheCrudo = undefined
      cb()
    }
  }
  window.addEventListener('storage', h)
  window.addEventListener(EVENTO, h)
  return () => {
    window.removeEventListener('storage', h)
    window.removeEventListener(EVENTO, h)
  }
}

function avisar() {
  cacheCrudo = undefined
  window.dispatchEvent(new Event(EVENTO))
}

function conservarClave(k: string) {
  return (CLAVES_DEL_NAVEGADOR as readonly string[]).includes(k)
}

function limpiarAlmacenajes() {
  for (const almacen of [window.localStorage, window.sessionStorage]) {
    const borrar: string[] = []
    for (let i = 0; i < almacen.length; i++) {
      const k = almacen.key(i)
      if (k?.startsWith('fixer-') && !conservarClave(k)) borrar.push(k)
    }
    for (const k of borrar) almacen.removeItem(k)
  }
}

export function claveDeCuenta(base: string, sesion: SesionFixer | null = leer()): string {
  if (!sesion) return base
  return `${base}:${sesion.tipo}:${sesion.id}`
}

export function guardarSesion(sesion: SesionFixer) {
  const actual = leer()
  if (actual && (actual.id !== sesion.id || actual.tipo !== sesion.tipo)) {
    cerrarSesion()
  }
  respaldo = sesion
  try {
    const crudo = JSON.stringify(sesion)
    window.localStorage.setItem(CLAVE, crudo)
    cacheCrudo = crudo
    cacheSesion = sesion
  } catch {
    /* sin almacenamiento */
  }
  avisar()
}

/**
 * Cambio de sesión con navegación (p. ej. el recorrido pasa del panel a Mi hogar).
 * Mientras la ruta no llega a `ruta`, las protecciones no redirigen a /ingresar.
 */
let destinoPendiente: string | null = null

export function cambiarSesionHacia(sesion: SesionFixer, ruta: string, navegar: (ruta: string) => void) {
  destinoPendiente = ruta
  navegar(ruta)
  guardarSesion(sesion)
}

/** true si hay que esperar: estamos saliendo hacia otra ruta tras un cambio de sesión. */
export function enTransicionDeSesion(pathname: string): boolean {
  if (!destinoPendiente) return false
  if (pathname === destinoPendiente || pathname.startsWith(`${destinoPendiente}/`)) {
    destinoPendiente = null
    return false
  }
  return true
}

export function cerrarSesion() {
  respaldo = null
  cacheCrudo = null
  cacheSesion = null
  try {
    limpiarAlmacenajes()
    window.localStorage.removeItem(CLAVE)
  } catch {
    /* sin almacenamiento */
  }
  avisar()
}

export function useSesion(): SesionFixer | null {
  return useSyncExternalStore(suscribir, leer, () => null)
}

export function useCerrarSesion() {
  return useCallback(() => cerrarSesion(), [])
}