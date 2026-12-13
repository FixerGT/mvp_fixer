import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { QuejasPanel } from '@/features/gestion-bc/components/quejas-panel'

export const metadata: Metadata = { title: 'Quejas' }

export default function PaginaQuejasPanel() {
  return (
    <ConPanel>
      <QuejasPanel />
    </ConPanel>
  )
}
