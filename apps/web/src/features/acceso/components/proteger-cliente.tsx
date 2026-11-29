'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { useEnCliente } from '@/shared/lib/repositorio'
import { enTransicionDeSesion, useSesion } from '../hooks/use-sesion'

/** /mi-hogar y subrutas exigen sesión de cliente. */
export function ProtegerCliente({ children }: { children: ReactNode }) {
  const sesion = useSesion()
  const router = useRouter()
  const pathname = usePathname()
  const enCliente = useEnCliente()
  const protegida = pathname.startsWith('/mi-hogar')
  const autorizado = sesion?.tipo === 'cliente'

  useEffect(() => {
    if (!enCliente || !protegida || autorizado) return
    if (enTransicionDeSesion(pathname)) return
    router.replace(`/ingresar?siguiente=${encodeURIComponent(pathname)}`)
  }, [enCliente, protegida, autorizado, router, pathname])

  if (!protegida) return children
  if (!enCliente || !autorizado) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-mut" aria-busy="true">
        <p>Cargando…</p>
      </div>
    )
  }

  return children
}