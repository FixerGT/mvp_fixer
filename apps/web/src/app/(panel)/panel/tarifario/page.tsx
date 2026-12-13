import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { TarifarioPanel } from '@/features/gestion-bc/components/tarifario-panel'

export const metadata: Metadata = { title: 'Tarifario' }

export default function PaginaTarifarioPanel() {
  return (
    <ConPanel>
      <TarifarioPanel />
    </ConPanel>
  )
}
