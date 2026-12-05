import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DetalleSolicitud } from '@/features/detalle-solicitud/components/detalle-solicitud'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { Cargando } from '@/features/panel-shell/components/ui'

export const metadata: Metadata = { title: 'Solicitud' }

// cacheComponents: el id se lee en el cliente con useParams() dentro de <Suspense>.
export default function PaginaSolicitud() {
  // data-detalle: en móvil, la bandeja se oculta y queda solo el detalle.
  return (
    <div data-detalle className="flex h-full min-h-0 flex-col">
      <Suspense fallback={<Cargando texto="Cargando solicitud…" />}>
        <ConPanel>
          <DetalleSolicitud />
        </ConPanel>
      </Suspense>
    </div>
  )
}
