import type { Metadata } from 'next'
import { Suspense } from 'react'
import { FichaClienteVista } from '@/features/operacion/components/ficha-cliente'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { Cargando } from '@/features/panel-shell/components/ui'

export const metadata: Metadata = { title: 'Ficha del cliente' }

// cacheComponents: el id se lee en el cliente con useParams() dentro de <Suspense>.
export default function PaginaFichaCliente() {
  return (
    <Suspense fallback={<Cargando texto="Cargando ficha…" />}>
      <ConPanel>
        <FichaClienteVista />
      </ConPanel>
    </Suspense>
  )
}
