import { Suspense } from 'react'
import { CargandoPersonal, VistaPersonal } from '@/features/personal/components/vista-personal'

// cacheComponents: `?como=` se lee con useSearchParams() en el cliente, dentro de <Suspense>.
export default function PaginaPersonal() {
  return (
    <Suspense fallback={<CargandoPersonal />}>
      <VistaPersonal />
    </Suspense>
  )
}
