import type { Metadata } from 'next'
import { FormularioPostulacion } from '@/features/postulacion/components/formulario-postulacion'
import { LateralTrabaja } from '@/features/postulacion/components/lateral-trabaja'

export const metadata: Metadata = {
  title: 'Trabaja con Fixer',
  description: 'Comparte tu perfil y únete al equipo de limpieza doméstica de Fixer en Guatemala.',
}

export default function Trabaja() {
  return (
    <div className="min-h-dvh bg-bg font-body">
      <main className="mx-auto grid max-w-[1120px] gap-8 px-4 py-8 md:grid-cols-[minmax(0,1fr)_320px] md:gap-10 md:px-8 md:py-14">
        <div className="order-2 md:order-1">
          <FormularioPostulacion />
        </div>
        <div className="order-1 md:order-2">
          <LateralTrabaja />
        </div>
      </main>
    </div>
  )
}