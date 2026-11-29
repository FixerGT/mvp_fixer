import type { Metadata } from 'next'
import { Suspense } from 'react'
import { FichaCliente } from '@/features/clientes/components/ficha-cliente'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { Cargando } from '@/features/panel-shell/components/ui'

export const metadata: Metadata = { title: 'Cliente' }

// cacheComponents: el id se lee en el cliente con useParams() dentro de <Suspense>.
export default function PaginaCliente() {
  return (
    <Suspense fallback={<Cargando texto="Cargando cliente…" />}>
      <ConPanel>
        <FichaCliente />
      </ConPanel>
    </Suspense>
  )
}
