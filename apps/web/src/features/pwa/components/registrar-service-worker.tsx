'use client'

import { useEffect } from 'react'
import { escucharInstalacion } from '../hooks/use-instalar'

/**
 * Registra `public/sw.js` solo en producción (en `next dev` guardaría archivos que cambian a cada
 * rato) y empieza a escuchar si el navegador permite instalar Fixer.
 */
export function RegistrarServiceWorker() {
  useEffect(() => {
    escucharInstalacion()
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {
      /* sin service worker Fixer funciona igual, solo sin pantalla «Sin conexión» */
    })
  }, [])
  return null
}
