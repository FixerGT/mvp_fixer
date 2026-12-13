import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { FacturasPanel } from '@/features/gestion-bc/components/facturas-panel'

export const metadata: Metadata = { title: 'Facturas' }

export default function PaginaFacturasPanel() {
  return (
    <ConPanel>
      <FacturasPanel />
    </ConPanel>
  )
}
