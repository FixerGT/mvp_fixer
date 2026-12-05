import type { Metadata } from 'next'
import { FormDisponibilidad } from '@/features/proveedor/components/form-disponibilidad'
import { DISPONIBILIDAD } from '@/features/proveedor/content/textos'

export const metadata: Metadata = {
  title: 'Disponibilidad',
  robots: { index: false },
}

export default function PaginaDisponibilidad() {
  return (
    <>
      <h1 className="font-head text-[28px] font-bold text-ink">{DISPONIBILIDAD.titulo}</h1>
      <p className="mt-1 text-[16px] text-mut">{DISPONIBILIDAD.intro}</p>
      <div className="mt-6">
        <FormDisponibilidad />
      </div>
    </>
  )
}
