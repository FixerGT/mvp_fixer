'use client'

import { useRouter } from 'next/navigation'
import { useCallback } from 'react'
import { cambiarSesionHacia } from '@/features/acceso/hooks/use-sesion'
import { repositorio } from '@/shared/lib/repositorio'
import { modoPrueba } from '@/shared/lib/rutas'
import { sesionDe, type DepsAtajo, type ResultadoAtajo } from '../model/atajos'
import type { PersonaId } from '../model/personas'
import { sesionesDemo } from './sesiones-demo'

/** Lo que necesitan los atajos en el navegador. */
export function depsDemo(cuentas?: boolean): DepsAtajo {
  return { repo: repositorio(), sesiones: sesionesDemo, modoPrueba: cuentas ?? modoPrueba() }
}

/**
 * Entra con la cuenta de una persona del recorrido y abre `ruta` en esta pestaña.
 * La sesión cambia con `cambiarSesionHacia`, así las protecciones no la mandan a otra entrada.
 */
export function useAbrirComo(cuentas?: boolean) {
  const router = useRouter()
  return useCallback(
    async (persona: PersonaId, ruta: string): Promise<ResultadoAtajo> => {
      const r = await sesionDe(persona, depsDemo(cuentas))
      if (!r.ok) return r
      cambiarSesionHacia(r.sesion, ruta, (destino) => router.push(destino))
      return { ok: true, mensaje: '' }
    },
    [router, cuentas],
  )
}
