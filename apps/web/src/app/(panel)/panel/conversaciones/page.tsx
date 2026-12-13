import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { BandejaConversaciones } from '@/features/sofia/components/bandeja-conversaciones'

export const metadata: Metadata = { title: 'Conversaciones' }

export default function PaginaConversaciones() {
  return (
    <ConPanel>
      <BandejaConversaciones />
    </ConPanel>
  )
}
