'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useSyncExternalStore } from 'react'
import { BotonPanel } from '@/features/panel-shell/components/ui'
import { lanzarRecorrido } from '../hooks/use-recorrido'
import { CLAVE_RECORRIDO_VISTO, marcarRecorridoVisto, puedeAutoArrancarRecorrido, recorridoYaVisto } from '../model/recorrido'

const EVENTO = 'fixer-recorrido-visto'

function suscribir(cb: () => void) {
  const alGuardar = (e: StorageEvent) => {
    if (e.key === CLAVE_RECORRIDO_VISTO) cb()
  }
  window.addEventListener(EVENTO, cb)
  window.addEventListener('storage', alGuardar)
  return () => {
    window.removeEventListener(EVENTO, cb)
    window.removeEventListener('storage', alGuardar)
  }
}

function leerVisto() {
  try {
    return recorridoYaVisto()
  } catch {
    return true
  }
}

function ocultar() {
  marcarRecorridoVisto()
  window.dispatchEvent(new Event(EVENTO))
}

/**
 * Primera visita a la bandeja o al resumen: ofrece el recorrido sin taparle nada a nadie.
 * Va en la página (no encima) y el recorrido solo empieza si la persona lo pide.
 */
export function InvitacionRecorrido() {
  const router = useRouter()
  const pathname = usePathname()
  // En el servidor y al hidratar cuenta como visto: no aparece y luego desaparece.
  const visto = useSyncExternalStore(suscribir, leerVisto, () => true)
  if (!puedeAutoArrancarRecorrido(pathname, visto)) return null

  return (
    <section
      aria-label="Recorrido del panel"
      className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-anil-l px-4 py-2"
    >
      <p className="min-w-0 flex-1 text-[13.5px] text-ink">¿Primera vez aquí? Te mostramos dónde está cada cosa.</p>
      <div className="flex gap-2">
        <BotonPanel
          onClick={() => {
            ocultar()
            lanzarRecorrido((r) => router.push(r))
          }}
        >
          Ver recorrido
        </BotonPanel>
        <BotonPanel variante="fantasma" onClick={ocultar}>
          Ahora no
        </BotonPanel>
      </div>
    </section>
  )
}
