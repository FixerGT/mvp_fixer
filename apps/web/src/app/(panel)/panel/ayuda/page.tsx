import type { Metadata } from 'next'
import { VistaAyuda } from '@/features/ayuda/components/vista-ayuda'
import { ConPanel } from '@/features/panel-shell/components/con-panel'

export const metadata: Metadata = { title: 'Ayuda' }

export default function PaginaAyuda() {
  return (
    <ConPanel>
      <VistaAyuda />
    </ConPanel>
  )
}