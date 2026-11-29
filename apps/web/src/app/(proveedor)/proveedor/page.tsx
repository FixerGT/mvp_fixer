import type { Metadata } from 'next'
import { ListaServiciosProveedor } from '@/features/proveedor/components/lista-servicios-proveedor'

export const metadata: Metadata = {
  title: 'Mis servicios',
  robots: { index: false },
}

export default function PaginaProveedor() {
  return (
    <>
      <h1 className="font-head text-[28px] font-bold text-ink">Hoy y próximos</h1>
      <div className="mt-6">
        <ListaServiciosProveedor />
      </div>
    </>
  )
}