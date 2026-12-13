import type { Metadata } from 'next'
import { TarifarioPanel } from '@/features/gestion-bc/components/tarifario-panel'

export const metadata: Metadata = { title: 'Tarifario' }

export default function PaginaTarifarioPanel() {
  return <TarifarioPanel />
}
