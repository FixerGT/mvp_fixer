'use client'

import { useEffect, useState } from 'react'
import { BotonesAcceso } from './botones-cuenta'

/**
 * Barra fija abajo en móvil con los dos botones.
 * Se esconde cuando el cierre (con sus propios botones) está en pantalla,
 * para no tener dos botones principales a la vez.
 */
export function BarraMovil() {
  const [oculta, setOculta] = useState(false)

  useEffect(() => {
    const cierre = document.getElementById('empezar')
    if (!cierre) return
    const io = new IntersectionObserver(([e]) => setOculta(!!e?.isIntersecting), { threshold: 0.15 })
    io.observe(cierre)
    return () => io.disconnect()
  }, [])

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(23_21_94/0.18)] transition-transform duration-300 motion-reduce:transition-none md:hidden ${
        oculta ? 'translate-y-full' : ''
      }`}
      inert={oculta}
    >
      <BotonesAcceso lugar="barra" />
    </div>
  )
}
