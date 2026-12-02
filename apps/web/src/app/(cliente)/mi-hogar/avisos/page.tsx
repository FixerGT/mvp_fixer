import type { Metadata } from 'next'
import { CentroAvisos } from '@/features/avisos/components/centro-avisos'

export const metadata: Metadata = {
  title: 'Avisos',
  robots: { index: false },
}

export default function PaginaAvisos() {
  return <CentroAvisos />
}
