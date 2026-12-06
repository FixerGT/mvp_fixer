'use client'

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { useEnCliente } from '@/shared/lib/en-cliente'
import type { Rol } from '../content/textos'
import { CLAVE_ROL } from './estado-inicial'

const EVENTO_ROL = 'fx-rol-cambio'

function leerRol(): Rol {
  try {
    return window.sessionStorage.getItem(CLAVE_ROL) === 'oficio' ? 'oficio' : 'cliente'
  } catch {
    return 'cliente'
  }
}

function suscribirRol(aviso: () => void) {
  window.addEventListener(EVENTO_ROL, aviso)
  return () => window.removeEventListener(EVENTO_ROL, aviso)
}

function guardarRol(rol: Rol) {
  try {
    window.sessionStorage.setItem(CLAVE_ROL, rol)
  } catch {
    /* sin almacenamiento: vale solo mientras esta pantalla esté abierta */
  }
  window.dispatchEvent(new Event(EVENTO_ROL))
}

/**
 * Qué grupo de botones de entrada toca:
 * sin sesión, los del rol elegido; con sesión, los de esa cuenta (no cambian con el selector).
 */
export type ClaveAcceso = Rol | 'sesion-cliente' | 'sesion-equipo' | 'sesion-proveedor' | 'sesion-postulante'
export const CLAVES_ACCESO: readonly ClaveAcceso[] = [
  'cliente',
  'oficio',
  'sesion-cliente',
  'sesion-equipo',
  'sesion-proveedor',
  'sesion-postulante',
]

interface ContextoLanding {
  /** null mientras se hidrata: todavía manda lo que marcó el script en línea. */
  rol: Rol | null
  /** true después de que la persona cambió de rol: solo entonces se anima el texto. */
  cambiado: boolean
  cambiarRol: (rol: Rol) => void
}

const Contexto = createContext<ContextoLanding | null>(null)

/** Estado compartido de la portada: el rol elegido en el selector. */
export function ProveedorLanding({ children }: { children: ReactNode }) {
  const rol = useSyncExternalStore(suscribirRol, leerRol, () => null)
  const [cambiado, setCambiado] = useState(false)
  const cambiarRol = useCallback((r: Rol) => {
    guardarRol(r)
    setCambiado(true)
  }, [])
  const valor = useMemo(() => ({ rol, cambiado, cambiarRol }), [rol, cambiado, cambiarRol])
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useLanding(): ContextoLanding {
  const ctx = useContext(Contexto)
  if (!ctx) throw new Error('useLanding debe usarse dentro de <ProveedorLanding>')
  return ctx
}

/** Grupo de botones de entrada que toca ahora; null mientras se hidrata. */
export function useClaveAcceso(): ClaveAcceso | null {
  const { rol } = useLanding()
  const sesion = useSesion()
  const enCliente = useEnCliente()
  if (!enCliente || rol === null) return null
  return sesion ? `sesion-${sesion.tipo}` : rol
}
