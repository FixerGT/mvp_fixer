import type { Metadata } from 'next'
import { Historial } from '@/features/recibos/components/historial'

export const metadata: Metadata = {
  title: 'Historial y recibos',
  robots: { index: false },
}

export default function PaginaHistorial() {
  return <Historial />
}
