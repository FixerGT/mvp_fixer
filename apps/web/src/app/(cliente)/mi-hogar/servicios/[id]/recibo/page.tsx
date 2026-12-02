import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PaginaRecibo } from '@/features/recibos/components/vista-recibo'

export const metadata: Metadata = {
  title: 'Recibo',
  robots: { index: false },
}

export default function PaginaReciboServicio() {
  return (
    <Suspense fallback={null}>
      <PaginaRecibo />
    </Suspense>
  )
}
