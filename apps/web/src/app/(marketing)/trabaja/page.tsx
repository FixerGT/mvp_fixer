import type { Metadata } from 'next'
import { FormularioPostulacion } from '@/features/postulacion/components/formulario-postulacion'
import { LateralTrabaja } from '@/features/postulacion/components/lateral-trabaja'
import { MarcoTrabaja } from '@/features/postulacion/components/marco-trabaja'

export const metadata: Metadata = {
  title: 'Postúlate como personal',
  description: 'Comparte tu perfil y únete al equipo de limpieza doméstica de Fixer en Guatemala.',
}

export default function Trabaja() {
  return (
    <MarcoTrabaja>
      <main className="mx-auto grid max-w-[1120px] gap-8 px-4 py-8 md:grid-cols-[minmax(0,1fr)_320px] md:gap-10 md:px-8 md:py-14">
        <div className="order-2 min-w-0 md:order-1">
          <FormularioPostulacion />
        </div>
        <div className="order-1 min-w-0 md:order-2">
          <LateralTrabaja />
        </div>
      </main>
    </MarcoTrabaja>
  )
}