import type { Metadata } from 'next'
import { MisGanancias } from '@/features/proveedor/components/mis-ganancias'
import { GANANCIAS } from '@/features/proveedor/content/textos'

export const metadata: Metadata = {
  title: 'Ganancias',
  robots: { index: false },
}

export default function PaginaGanancias() {
  return (
    <>
      <h1 className="font-head text-[28px] font-bold text-ink">{GANANCIAS.titulo}</h1>
      <div className="mt-6">
        <MisGanancias />
      </div>
    </>
  )
}
