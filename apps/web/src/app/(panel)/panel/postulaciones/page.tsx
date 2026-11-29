import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { Cargando } from '@/features/panel-shell/components/ui'
import { VistaPostulaciones } from '@/features/postulaciones/components/vista-postulaciones'

export const metadata: Metadata = { title: 'Postulaciones' }

export default function PaginaPostulaciones() {
  return (
    <ConPanel>
      <div className="h-full min-h-0" data-tour="postulaciones">
        <Suspense fallback={<Cargando texto="Cargando postulaciones…" />}>
          <VistaPostulaciones />
        </Suspense>
      </div>
    </ConPanel>
  )
}