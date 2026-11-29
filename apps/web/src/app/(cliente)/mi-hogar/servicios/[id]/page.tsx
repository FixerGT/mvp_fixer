import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CargandoSeguimiento } from '@/features/seguimiento/components/seguimiento'
import { SeguimientoSesion } from '@/features/seguimiento/components/seguimiento-sesion'

export const metadata: Metadata = {
  title: 'Tu servicio',
  robots: { index: false },
}

export default function PaginaServicioCliente() {
  return (
    <Suspense fallback={<CargandoSeguimiento />}>
      <SeguimientoSesion />
    </Suspense>
  )
}