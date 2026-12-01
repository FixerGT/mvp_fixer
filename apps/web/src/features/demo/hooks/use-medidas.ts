'use client'

import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'

const ESCRITORIO = '(min-width: 1024px)'

function suscribirEscritorio(aviso: () => void) {
  const mq = window.matchMedia(ESCRITORIO)
  mq.addEventListener('change', aviso)
  return () => mq.removeEventListener('change', aviso)
}

/** true con pantalla ancha (lg): los tres marcos lado a lado. */
export function useEscritorio(): boolean {
  return useSyncExternalStore(
    suscribirEscritorio,
    () => window.matchMedia(ESCRITORIO).matches,
    () => true,
  )
}

export interface Tamano {
  ancho: number
  alto: number
}

/** Tamaño de un elemento; se actualiza cuando cambia. null hasta medirlo. */
export function useTamano(ref: RefObject<HTMLElement | null>): Tamano | null {
  const [tamano, setTamano] = useState<Tamano | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new ResizeObserver(([e]) => {
      if (!e) return
      const { width, height } = e.contentRect
      setTamano((t) =>
        t && Math.abs(t.ancho - width) < 0.5 && Math.abs(t.alto - height) < 0.5
          ? t
          : { ancho: width, alto: height },
      )
    })
    obs.observe(el)
    return () => obs.disconnect()
  }, [ref])
  return tamano
}
