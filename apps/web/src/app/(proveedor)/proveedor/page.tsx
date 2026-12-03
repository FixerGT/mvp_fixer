import type { Metadata } from 'next'
import { InicioDelDia } from '@/features/proveedor/components/inicio-del-dia'
import { INICIO } from '@/features/proveedor/content/textos'

export const metadata: Metadata = {
  title: 'Mis servicios',
  robots: { index: false },
}

export default function PaginaProveedor() {
  return (
    <>
      <h1 className="font-head text-[28px] font-bold text-ink">{INICIO.titulo}</h1>
      <div className="mt-6">
        <InicioDelDia />
      </div>
    </>
  )
}
