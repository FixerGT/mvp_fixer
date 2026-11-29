import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { TableroPostulaciones } from '@/features/postulaciones/components/tablero-postulaciones'

export const metadata: Metadata = { title: 'Postulaciones' }

export default function PaginaPostulaciones() {
  return (
    <ConPanel>
      <div data-tour="postulaciones">
        <TableroPostulaciones />
      </div>
    </ConPanel>
  )
}