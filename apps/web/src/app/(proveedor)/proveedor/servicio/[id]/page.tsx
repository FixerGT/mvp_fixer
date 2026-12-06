import type { Metadata } from 'next'
import { Suspense } from 'react'
import { VistaServicioProveedor } from '@/features/proveedor/components/vista-servicio-proveedor'

export const metadata: Metadata = {
  title: 'Servicio',
  robots: { index: false },
}

export default function PaginaServicioProveedor() {
  return (
    <Suspense fallback={<p className="py-8 text-center text-mut">Cargando…</p>}>
      <VistaServicioProveedor />
    </Suspense>
  )
}