import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { CoberturaPanel } from '@/features/gestion-bc/components/cobertura-panel'

export const metadata: Metadata = { title: 'Cobertura' }

export default function PaginaCoberturaPanel() {
  return (
    <ConPanel>
      <CoberturaPanel />
    </ConPanel>
  )
}
