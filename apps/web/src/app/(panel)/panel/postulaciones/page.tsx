import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'

export const metadata: Metadata = { title: 'Postulaciones' }

// Frente "postulaciones": tablero por etapas.
export default function PaginaPostulaciones() {
  return (
    <ConPanel>
      <p className="p-6" data-tour="postulaciones">
        Postulaciones (en construcción)
      </p>
    </ConPanel>
  )
}
