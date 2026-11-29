import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'

export const metadata: Metadata = { title: 'Ayuda' }

// Frente "crm": preguntas frecuentes + volver a ver el recorrido guiado.
export default function PaginaAyuda() {
  return (
    <ConPanel>
      <p className="p-6">Ayuda (en construcción)</p>
    </ConPanel>
  )
}
