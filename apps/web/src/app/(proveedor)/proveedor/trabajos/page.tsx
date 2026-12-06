import type { Metadata } from 'next'
import { TrabajosCerca } from '@/features/ofertas/components/trabajos-cerca'

export const metadata: Metadata = {
  title: 'Trabajos cerca',
  robots: { index: false },
}

export default function PaginaTrabajosCerca() {
  return (
    <div>
      <h1 className="font-head text-[28px] font-bold text-ink">Trabajos cerca</h1>
      <div className="mt-2">
        <TrabajosCerca />
      </div>
    </div>
  )
}
