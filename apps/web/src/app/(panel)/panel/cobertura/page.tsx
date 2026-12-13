import type { Metadata } from 'next'
import { CoberturaPanel } from '@/features/gestion-bc/components/cobertura-panel'

export const metadata: Metadata = { title: 'Cobertura' }

export default function PaginaCoberturaPanel() {
  return <CoberturaPanel />
}
