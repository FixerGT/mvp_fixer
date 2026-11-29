'use client'

import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { useEnCliente } from '@/shared/lib/repositorio'
import { enTransicionDeSesion, useSesion } from '../hooks/use-sesion'

/**
 * Protege rutas del panel: exige sesión de equipo.
 * Muestra un estado de carga breve para evitar parpadeo antes de redirigir.
 */
export function RequiereSesionEquipo({ children }: { children: ReactNode }) {
  const sesion = useSesion()
  const router = useRouter()
  const enCliente = useEnCliente()
  const autorizado = sesion?.tipo === 'equipo'

  useEffect(() => {
    if (!enCliente || autorizado) return
    if (enTransicionDeSesion(window.location.pathname)) return
    const destino =
      typeof window !== 'undefined'
        ? `/ingresar?equipo=1&siguiente=${encodeURIComponent(window.location.pathname)}`
        : '/ingresar?equipo=1'
    router.replace(destino)
  }, [enCliente, autorizado, router])

  if (!enCliente || !autorizado) {
    return (
      <div className="grid min-h-dvh place-items-center bg-bg font-ui text-mut" aria-busy="true">
        <p>Cargando…</p>
      </div>
    )
  }

  return children
}