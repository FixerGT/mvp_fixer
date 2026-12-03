import type { Metadata } from 'next'
import { MisCalificaciones } from '@/features/proveedor/components/mis-calificaciones'
import { CALIFICACIONES } from '@/features/proveedor/content/textos'

export const metadata: Metadata = {
  title: 'Calificaciones',
  robots: { index: false },
}

export default function PaginaCalificaciones() {
  return (
    <>
      <h1 className="font-head text-[28px] font-bold text-ink">{CALIFICACIONES.titulo}</h1>
      <div className="mt-6">
        <MisCalificaciones />
      </div>
    </>
  )
}
