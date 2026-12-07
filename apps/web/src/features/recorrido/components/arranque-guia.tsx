'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useSyncExternalStore } from 'react'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { PASOS_PUERTA } from '../content/pasos-puerta'
import { lanzarRecorrido } from '../hooks/use-recorrido'
import {
  debeArrancarGuia,
  recorridoDePuertaVisto,
  type PuertaRecorrido,
} from '../model/recorrido'

const EVENTO = 'fixer-recorrido-visto'

function suscribir(cb: () => void) {
  const alGuardar = (e: StorageEvent) => {
    if (e.key?.startsWith('fixer-recorrido-visto')) cb()
  }
  window.addEventListener(EVENTO, cb)
  window.addEventListener('storage', alGuardar)
  return () => {
    window.removeEventListener(EVENTO, cb)
    window.removeEventListener('storage', alGuardar)
  }
}

function sesionDePuerta(puerta: PuertaRecorrido, tipo: string | undefined): boolean {
  if (puerta === 'cliente') return tipo === 'cliente'
  if (puerta === 'proveedor') return tipo === 'proveedor'
  return tipo === 'equipo'
}

/**
 * La primera vez que entras al inicio de tu puerta, parte la guía.
 * El signo ? la repite cuando quieras. Las pruebas automáticas no la abren solas.
 */
export function ArranqueGuia({ puerta }: { puerta: PuertaRecorrido }) {
  const router = useRouter()
  const pathname = usePathname()
  const sesion = useSesion()
  const visto = useSyncExternalStore(
    suscribir,
    () => {
      try {
        return recorridoDePuertaVisto(puerta)
      } catch {
        return true
      }
    },
    () => true,
  )

  useEffect(() => {
    if (!sesionDePuerta(puerta, sesion?.tipo)) return
    const automatico = typeof navigator !== 'undefined' && navigator.webdriver
    if (!debeArrancarGuia({ puerta, pathname, visto, automatico })) return
    let vivo = true
    const id = window.setTimeout(() => {
      if (!vivo) return
      lanzarRecorrido((ruta) => router.push(ruta), { puerta, pasos: PASOS_PUERTA[puerta] })
    }, 600)
    return () => {
      vivo = false
      window.clearTimeout(id)
    }
  }, [pathname, puerta, router, sesion?.tipo, visto])

  return null
}
