import type { Metadata } from 'next'
import { DatosPersonal } from '@/features/cuenta/components/datos-personal'
import { EDITAR } from '@/features/cuenta/content/textos'

export const metadata: Metadata = {
  title: 'Mis datos',
  robots: { index: false },
}

export default function PaginaDatosPersonal() {
  return (
    <>
      <h1 className="font-head text-[28px] font-bold text-ink">Mis datos</h1>
      <p className="mt-1 text-[16px] text-mut">{EDITAR.introPersonal}</p>
      <div className="mt-6 max-w-xl">
        <DatosPersonal />
      </div>
    </>
  )
}