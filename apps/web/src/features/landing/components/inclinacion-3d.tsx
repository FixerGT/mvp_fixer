'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { alAcercarse, cargarGsap } from '../animations/cargar-gsap'
import { crearInclinacion } from '../animations/inclinacion'
import { useMovimientoReducido } from '../hooks/use-movimiento-reducido'

/** Envuelve fichas `[data-ficha]` y les da inclinación 3D (puntero o scroll). */
export function Inclinacion3D({ children, className }: { children: ReactNode; className?: string }) {
  const raiz = useRef<HTMLDivElement>(null)
  const reducido = useMovimientoReducido()

  useEffect(() => {
    const el = raiz.current
    if (!el || reducido) return
    let vivo = true
    let deshacer = () => {}
    const dejar = alAcercarse(el, () => {
      cargarGsap().then((g) => {
        if (vivo) deshacer = crearInclinacion(g, el)
      })
    })
    return () => {
      vivo = false
      dejar()
      deshacer()
    }
  }, [reducido])

  return (
    <div ref={raiz} className={`oficios-escenario ${className ?? ''}`}>
      {children}
    </div>
  )
}
