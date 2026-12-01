'use client'

import { useEffect, useState } from 'react'
import { CrearCuenta, Ingresar } from './botones-cuenta'

/**
 * Barra fija abajo en móvil con los dos botones.
 * Se esconde mientras los botones de la portada o el cierre están en pantalla,
 * para no tener dos botones principales a la vez.
 */
export function BarraMovil() {
  const [oculta, setOculta] = useState(true)

  useEffect(() => {
    const vigilados = ['portada-acciones', 'empezar']
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el)
    // El observador avisa del estado inicial de cada uno: de ahí sale si la barra se ve.
    const visibles = new Set<Element>()
    const io = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) visibles.add(e.target)
          else visibles.delete(e.target)
        }
        setOculta(visibles.size > 0)
      },
      { threshold: 0.15 },
    )
    for (const el of vigilados) io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(23_21_94/0.18)] transition-transform duration-300 md:hidden ${
        oculta ? 'translate-y-full' : ''
      }`}
      inert={oculta}
    >
      <div className="grid grid-cols-2 gap-3">
        <Ingresar estilo="secundario" className="min-h-[50px] px-3" />
        <CrearCuenta estilo="principal" className="min-h-[50px] px-3" />
      </div>
    </div>
  )
}
