import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { LiquidacionesPanel } from '@/features/gestion-bc/components/liquidaciones-panel'

export const metadata: Metadata = { title: 'Liquidaciones' }

export default function PaginaLiquidacionesPanel() {
  return (
    <ConPanel>
      <LiquidacionesPanel />
    </ConPanel>
  )
}
