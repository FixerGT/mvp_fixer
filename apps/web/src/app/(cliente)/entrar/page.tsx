import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CargandoEntrar, Entrar } from '@/features/cuenta/components/entrar'

export const metadata: Metadata = {
  title: 'Entrar',
  description: 'Entra con tu número de WhatsApp y un código. Sin contraseñas.',
  robots: { index: false, follow: false },
}

// cacheComponents: `?volver=` solo se conoce al abrir la página. Se lee con useSearchParams() en el cliente.
export default function PaginaEntrar() {
  return (
    <Suspense fallback={<CargandoEntrar />}>
      <Entrar />
    </Suspense>
  )
}
