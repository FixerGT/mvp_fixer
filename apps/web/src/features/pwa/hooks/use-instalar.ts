'use client'

import { useCallback, useSyncExternalStore } from 'react'

/** Evento de Chrome/Android para ofrecer la instalación (no está en los tipos de TypeScript). */
interface EventoInstalar extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let pendiente: EventoInstalar | null = null
let escuchando = false
const escuchas = new Set<() => void>()

function avisar() {
  for (const cb of escuchas) cb()
}

/**
 * Empieza a escuchar `beforeinstallprompt` lo antes posible (lo llama el layout raíz).
 * Se guarda el evento en vez de dejar que el navegador muestre su aviso: así no molestamos y el
 * botón «Instalar Fixer en tu teléfono» aparece solo en Mi hogar y en la vista del personal.
 */
export function escucharInstalacion() {
  if (escuchando || typeof window === 'undefined') return
  escuchando = true
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    pendiente = e as EventoInstalar
    avisar()
  })
  window.addEventListener('appinstalled', () => {
    pendiente = null
    avisar()
  })
}

function suscribir(cb: () => void) {
  escucharInstalacion()
  escuchas.add(cb)
  return () => {
    escuchas.delete(cb)
  }
}

/** `disponible`: el navegador permite instalar ahora. Safari en iPhone no lo permite así. */
export function useInstalar() {
  const evento = useSyncExternalStore(
    suscribir,
    () => pendiente,
    () => null,
  )
  const instalar = useCallback(async () => {
    const e = pendiente
    if (!e) return
    await e.prompt()
    await e.userChoice.catch(() => null)
    // El evento sirve una sola vez.
    pendiente = null
    avisar()
  }, [])
  return { disponible: evento !== null, instalar }
}
