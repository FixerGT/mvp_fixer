import type { Metadata } from 'next'
import { LiquidacionesPanel } from '@/features/gestion-bc/components/liquidaciones-panel'

export const metadata: Metadata = { title: 'Liquidaciones' }

export default function PaginaLiquidacionesPanel() {
  return <LiquidacionesPanel />
}
