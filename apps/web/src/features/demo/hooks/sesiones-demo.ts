'use client'

import type { SesionFixer } from '@/features/acceso/hooks/use-sesion'
import type { SesionesDemo } from '../model/atajos'
import type { PersonaId } from '../model/personas'

/**
 * Sesiones del recorrido, una por persona, para pasar de una cuenta a otra sin pedir un
 * código cada vez (cada teléfono solo puede pedir unos pocos por hora).
 * La clave no empieza con `fixer-`: así no se borra al cambiar de cuenta.
 * La sesión activa sigue siendo la de `use-sesion` (`guardarSesion`, `cambiarSesionHacia`).
 */
const CLAVE = 'fx-demo-sesiones'

type Guardadas = Partial<Record<PersonaId, SesionFixer>>

function leerTodas(): Guardadas {
  try {
    const crudo = window.localStorage.getItem(CLAVE)
    const o: unknown = crudo ? JSON.parse(crudo) : {}
    return o && typeof o === 'object' ? (o as Guardadas) : {}
  } catch {
    return {}
  }
}

export const sesionesDemo: SesionesDemo & { borrar(): void } = {
  leer(persona) {
    return leerTodas()[persona] ?? null
  },
  guardar(persona, sesion) {
    try {
      window.localStorage.setItem(CLAVE, JSON.stringify({ ...leerTodas(), [persona]: sesion }))
    } catch {
      /* sin almacenamiento: se pedirá otro código la próxima vez */
    }
  },
  borrar() {
    try {
      window.localStorage.removeItem(CLAVE)
    } catch {
      /* nada */
    }
  },
}
