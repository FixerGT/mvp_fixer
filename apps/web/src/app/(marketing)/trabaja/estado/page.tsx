import type { Metadata } from 'next'
import { MarcoIngresar } from '@/features/acceso/components/marco-ingresar'
import { VistaEstadoPostulacion } from '@/features/postulacion/components/estado-postulacion'

export const metadata: Metadata = {
  title: 'Cómo va tu postulación',
  robots: { index: false },
}

export default function PaginaEstadoPostulacion() {
  return (
    <MarcoIngresar>
      <VistaEstadoPostulacion />
    </MarcoIngresar>
  )
}
