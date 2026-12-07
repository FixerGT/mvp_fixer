'use client'

import type { SesionAcceso, TipoCuenta } from '@fixer/domain'
import { useCallback, useSyncExternalStore } from 'react'
import { CLAVES_RECORRIDO_VISTO } from '@/features/recorrido/model/recorrido'
import { CLAVE_DATOS_DEMO, CLAVE_SESION } from '../lib/claves'

export type TipoSesion = TipoCuenta

/**
 * Lo que la web recuerda de la sesión abierta con teléfono + código.
 * Fase 3: el token vive en una cookie httpOnly; aquí quedan solo el tipo, el id y el vencimiento.
 */
export interface SesionFixer {
  tipo: TipoSesion
  id: string
  /** ISO. Pasada esta fecha la sesión ya no cuenta y hay que volver a entrar. */
  expiraEn: string
  /** Solo mock: con él se cierra la sesión en el repositorio. */
  token?: string
}

export function sesionDesdeAcceso(s: SesionAcceso): SesionFixer {
  return { tipo: s.tipo, id: s.cuentaId, expiraEn: s.expiraEn, ...(s.token ? { token: s.token } : {}) }
}

const CLAVE = CLAVE_SESION
const EVENTO = 'fixer-sesion-cambio'

/**
 * Claves que no se borran al cerrar sesión ni al cambiar de cuenta.
 * `CLAVE_DATOS_DEMO` guarda postulaciones y solicitudes: si se borra al entrar al panel, no llegan.
 */
export const CLAVES_DEL_NAVEGADOR = [
  CLAVE_DATOS_DEMO,
  'fixer-demo-v3',
  'fixer-panel-sidebar',
  'fx-intro',
  ...CLAVES_RECORRIDO_VISTO,
] as const

let respaldo: SesionFixer | null = null
let cacheCrudo: string | null | undefined
let cacheSesion: SesionFixer | null = null

function parsear(crudo: string | null): SesionFixer | null {
  if (!crudo) return null
  try {
    const o = JSON.parse(crudo) as SesionFixer
    if (o.tipo !== 'cliente' && o.tipo !== 'equipo' && o.tipo !== 'proveedor' && o.tipo !== 'postulante')
      return null
    if (typeof o.id !== 'string' || !o.id) return null
    // Sesiones viejas (sin vencimiento) o vencidas: hay que volver a entrar con el código.
    if (typeof o.expiraEn !== 'string') return null
    return vigente(o)
  } catch {
    return null
  }
}

function vigente(s: SesionFixer | null): SesionFixer | null {
  return s && Date.parse(s.expiraEn) > Date.now() ? s : null
}

function leer(): SesionFixer | null {
  if (typeof window === 'undefined') return vigente(respaldo)
  try {
    const crudo = window.localStorage.getItem(CLAVE)
    if (crudo === cacheCrudo) return cacheSesion ?? vigente(respaldo)
    cacheCrudo = crudo
    cacheSesion = parsear(crudo)
    return cacheSesion ?? vigente(respaldo)
  } catch {
    return vigente(respaldo)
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

export function claveDeCuenta(
  base: string,
  sesion: Pick<SesionFixer, 'tipo' | 'id'> | null = leer(),
): string {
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
let destinoPendiente: { ruta: string; hasta: number } | null = null

/** Si la navegación no llega (p. ej. a una página sin protección), la espera no se queda pegada. */
const ESPERA_MAXIMA_MS = 5_000

function esperarDestino(ruta: string) {
  destinoPendiente = { ruta: ruta.split(/[?#]/)[0] || '/', hasta: Date.now() + ESPERA_MAXIMA_MS }
}

export function cambiarSesionHacia(sesion: SesionFixer, ruta: string, navegar: (ruta: string) => void) {
  esperarDestino(ruta)
  navegar(ruta)
  guardarSesion(sesion)
}

/** true si hay que esperar: estamos saliendo hacia otra ruta tras un cambio de sesión. */
export function enTransicionDeSesion(pathname: string): boolean {
  if (!destinoPendiente) return false
  const { ruta, hasta } = destinoPendiente
  if (Date.now() > hasta || pathname === ruta || pathname.startsWith(`${ruta}/`)) {
    destinoPendiente = null
    return false
  }
  return true
}

/** Cierra la sesión y navega a `ruta` sin que las protecciones redirijan a otra entrada. */
export function cerrarSesionHacia(ruta: string, navegar: (ruta: string) => void) {
  esperarDestino(ruta)
  navegar(ruta)
  cerrarSesion()
}

/** Sesión guardada ahora mismo (fuera de React). */
export function sesionActual(): SesionFixer | null {
  return leer()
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