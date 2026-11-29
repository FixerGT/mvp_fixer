'use client'

import { useRouter } from 'next/navigation'
import { useCallback } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { cerrarSesionHacia, sesionActual } from './use-sesion'

/**
 * Cerrar sesión: la invalida en el repositorio, borra lo que el navegador guardaba de esa cuenta
 * (borradores incluidos) y lleva a `destino` sin pasar por otra pantalla de entrada.
 */
export function useSalir(destino: string) {
  const router = useRouter()
  return useCallback(async () => {
    const token = sesionActual()?.token
    await repositorio().cerrarSesion(token)
    cerrarSesionHacia(destino, (ruta) => router.replace(ruta))
  }, [destino, router])
}
