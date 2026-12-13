import type { Metadata } from 'next'
import { QuejasPanel } from '@/features/gestion-bc/components/quejas-panel'

export const metadata: Metadata = { title: 'Quejas' }

export default function PaginaQuejasPanel() {
  return <QuejasPanel />
}
