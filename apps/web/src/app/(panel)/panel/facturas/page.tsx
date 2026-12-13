import type { Metadata } from 'next'
import { FacturasPanel } from '@/features/gestion-bc/components/facturas-panel'

export const metadata: Metadata = { title: 'Facturas' }

export default function PaginaFacturasPanel() {
  return <FacturasPanel />
}
