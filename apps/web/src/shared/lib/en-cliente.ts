'use client'

import { useSyncExternalStore } from 'react'

const sinSuscripcion = () => () => {}

/**
 * true en el navegador después de hidratar; false en el servidor y mientras se hidrata.
 * Vive aparte del repositorio para que las pantallas públicas lo usen sin cargar los datos.
 */
export function useEnCliente(): boolean {
  return useSyncExternalStore(
    sinSuscripcion,
    () => true,
    () => false,
  )
}
