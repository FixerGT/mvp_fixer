import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CargandoSeguimiento, Seguimiento } from '@/features/seguimiento/components/seguimiento'

export const metadata: Metadata = {
  title: 'Tu solicitud',
  // Enlace privado: no debe aparecer en buscadores.
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

// cacheComponents: el token solo se conoce al abrir el enlace. Se lee con useParams() en el cliente.
export default function PaginaSeguimiento() {
  return (
    <Suspense fallback={<CargandoSeguimiento />}>
      <Seguimiento />
    </Suspense>
  )
}
